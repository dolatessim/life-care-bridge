import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Errors whose message is safe to show the caller. Anything else is reported
// as a generic failure so internal database / Stripe detail never leaks out.
class ClientError extends Error {}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new ClientError("Missing authorization header");

    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? ""
    );
    const token = authHeader.replace("Bearer ", "");
    const { data: claims, error: claimsErr } = await supabaseClient.auth.getClaims(token);
    if (claimsErr || !claims?.claims) throw new ClientError("Unauthorized");
    const userId = claims.claims.sub as string;

    const { bookingId } = await req.json();
    if (!bookingId || !UUID_RE.test(bookingId)) throw new ClientError("Invalid bookingId");

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    // Load booking and verify caller is the client, the professional, or an admin
    const { data: booking } = await supabaseAdmin
      .from("bookings")
      .select("id, client_id, professional_id, payment_intent_id, payment_status, status, total_amount, scheduled_at")
      .eq("id", bookingId)
      .single();
    // Same message as the authorization failure below, so the response cannot be
    // used to discover which booking ids exist.
    if (!booking) throw new ClientError("This booking is not available");

    const { data: prof } = await supabaseAdmin
      .from("professional_profiles")
      .select("user_id")
      .eq("id", booking.professional_id)
      .single();

    const { data: isAdmin } = await supabaseAdmin.rpc("has_role", { _user_id: userId, _role: "admin" });

    const isClient = booking.client_id === userId;
    const isProfessional = prof?.user_id === userId;
    const allowed = isClient || isProfessional || isAdmin === true;
    if (!allowed) throw new ClientError("This booking is not available");

    // A client may only cancel a booking that has not already happened and has not
    // already been completed, cancelled or refunded. Professionals and admins keep
    // discretion to cancel and refund at any point.
    if (isClient && !isProfessional && isAdmin !== true) {
      if (booking.status === "completed" || booking.status === "cancelled") {
        throw new ClientError("This booking can no longer be cancelled");
      }
      if (booking.payment_status === "refunded") {
        throw new ClientError("This booking has already been refunded");
      }
      if (booking.scheduled_at && new Date(booking.scheduled_at).getTime() <= Date.now()) {
        throw new ClientError("This booking can no longer be cancelled");
      }
    }

    if (booking.payment_status === "refunded") {
      return new Response(JSON.stringify({ ok: true, refunded: false, reason: "already_refunded" }), {
        status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (booking.payment_status !== "paid") {
      // Nothing to refund on Stripe side; just mark cancelled
      await supabaseAdmin.from("bookings").update({ status: "cancelled" }).eq("id", bookingId);
      return new Response(JSON.stringify({ ok: true, refunded: false, reason: "not_paid" }), {
        status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!booking.payment_intent_id || booking.payment_intent_id.startsWith("cs_")) {
      throw new ClientError("This booking cannot be refunded automatically");
    }

    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", { apiVersion: "2025-08-27.basil" });
    const refund = await stripe.refunds.create({
      payment_intent: booking.payment_intent_id,
      reason: "requested_by_customer",
      refund_application_fee: true,
      reverse_transfer: true,
    });

    await supabaseAdmin
      .from("bookings")
      .update({ status: "cancelled", payment_status: "refunded" })
      .eq("id", bookingId);

    return new Response(JSON.stringify({ ok: true, refunded: true, refundId: refund.id }), {
      status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("refund-booking error:", err);
    const isClientError = err instanceof ClientError;
    return new Response(
      JSON.stringify({
        error: isClientError
          ? (err as Error).message
          : "We could not process the cancellation. Please try again.",
      }),
      {
        status: isClientError ? 400 : 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
