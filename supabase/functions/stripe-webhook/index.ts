import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, stripe-signature",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405, headers: corsHeaders });

  const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", { apiVersion: "2025-08-27.basil" });
  const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
  if (!webhookSecret) {
    return new Response(JSON.stringify({ error: "Webhook secret not configured" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const signature = req.headers.get("stripe-signature");
  if (!signature) return new Response("Missing signature", { status: 400, headers: corsHeaders });

  const body = await req.text();
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(body, signature, webhookSecret);
  } catch (err) {
    console.error("Signature verification failed:", (err as Error).message);
    return new Response(`Webhook Error: ${(err as Error).message}`, { status: 400, headers: corsHeaders });
  }

  const supabaseAdmin = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
  );

  try {
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded": {
        const session = event.data.object as Stripe.Checkout.Session;
        // We stored session.id in payment_intent_id during create-checkout
        const paymentIntentId = typeof session.payment_intent === "string"
          ? session.payment_intent
          : session.payment_intent?.id;

        // Multibanco is a delayed-notification method: the session completes
        // while payment_status is still "unpaid"/"no_payment_required" until
        // the customer pays the reference at an ATM or via homebanking.
        // Only confirm the booking once Stripe reports the money as paid.
        const isPaid = session.payment_status === "paid";

        // The first event overwrites payment_intent_id with the payment intent,
        // so later async events must match on either identifier.
        const ids = [session.id, paymentIntentId].filter(Boolean) as string[];

        const { data: booking } = await supabaseAdmin
          .from("bookings")
          .update({
            payment_status: isPaid ? "paid" : "processing",
            ...(isPaid ? { status: "confirmed" } : {}),
            // overwrite session id with the actual payment intent for refunds
            payment_intent_id: paymentIntentId || session.id,
          })
          .in("payment_intent_id", ids)
          .select("id")
          .maybeSingle();
        console.log(isPaid ? "Booking marked paid:" : "Booking awaiting Multibanco payment:", booking?.id);
        break;
      }
      case "checkout.session.expired":
      case "checkout.session.async_payment_failed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const pi = typeof session.payment_intent === "string"
          ? session.payment_intent
          : session.payment_intent?.id;
        await supabaseAdmin
          .from("bookings")
          .update({ payment_status: "failed", status: "cancelled" })
          .in("payment_intent_id", [session.id, pi].filter(Boolean) as string[]);
        break;
      }
      case "charge.refunded":
      case "payment_intent.canceled": {
        const obj = event.data.object as Stripe.Charge | Stripe.PaymentIntent;
        const piId = "payment_intent" in obj && obj.payment_intent
          ? typeof obj.payment_intent === "string" ? obj.payment_intent : obj.payment_intent.id
          : obj.id;
        if (piId) {
          await supabaseAdmin
            .from("bookings")
            .update({ payment_status: "refunded", status: "cancelled" })
            .eq("payment_intent_id", piId);
        }
        break;
      }
      default:
        console.log("Unhandled event:", event.type);
    }

    return new Response(JSON.stringify({ received: true }), {
      status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("Webhook handler error:", err);
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
