import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey, x-internal-secret",
};

const esc = (v: unknown) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

  const supabaseAdmin = createClient(Deno.env.get("SUPABASE_URL") ?? "", serviceKey);

  // Only internal server-side callers may trigger transactional email.
  const bearer = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  const headerSecret = (req.headers.get("x-internal-secret") ?? "").trim();
  let authorized = serviceKey.length > 0 && bearer === serviceKey;
  if (!authorized && headerSecret) {
    const { data: secretRow } = await supabaseAdmin
      .from("internal_function_secrets")
      .select("value")
      .eq("name", "internal_caller")
      .maybeSingle();
    authorized = !!secretRow?.value && secretRow.value === headerSecret;
  }
  if (!authorized) {
    return new Response(JSON.stringify({ error: "Not authorized" }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 401,
    });
  }

  try {
    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
    if (!RESEND_API_KEY) {
      return new Response(JSON.stringify({ error: "Email service not configured" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    const { bookingId } = await req.json();
    if (!bookingId) throw new Error("Missing bookingId");

    // Get booking details
    const { data: booking } = await supabaseAdmin
      .from("bookings")
      .select("*, services(name, duration_minutes)")
      .eq("id", bookingId)
      .maybeSingle();
    if (!booking) throw new Error("Booking not found");
    const bookingService = booking.services;
    const serviceName = esc(bookingService?.name || "a service");
    const duration = esc(bookingService?.duration_minutes || 60);

    // Get professional's user_id and email
    const { data: prof } = await supabaseAdmin
      .from("professional_profiles")
      .select("user_id, title")
      .eq("id", booking.professional_id)
      .maybeSingle();
    if (!prof) throw new Error("Professional not found");

    const { data: { user: profUser } } = await supabaseAdmin.auth.admin.getUserById(prof.user_id);

    // Get client email and name
    const { data: { user: clientUser } } = await supabaseAdmin.auth.admin.getUserById(booking.client_id);

    const { data: clientProfile } = await supabaseAdmin
      .from("profiles")
      .select("full_name")
      .eq("user_id", booking.client_id)
      .maybeSingle();

    const clientName = esc(clientProfile?.full_name || "A client");
    const amount = esc(Number(booking.total_amount ?? 0).toFixed(2));
    const profTitle = esc(prof.title || "");
    const scheduledAt = esc(
      booking.scheduled_at
        ? new Date(booking.scheduled_at).toLocaleString("en-US", {
            weekday: "long", year: "numeric", month: "long", day: "numeric",
            hour: "numeric", minute: "2-digit",
          })
        : "TBD"
    );

    const senderEmail = Deno.env.get("SENDER_EMAIL") || "HealthConnect <onboarding@resend.dev>";
    const results: { to: string; data: unknown }[] = [];

    // Email to professional
    if (profUser?.email) {
      const profRes = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${RESEND_API_KEY}` },
        body: JSON.stringify({
          from: senderEmail,
          to: [profUser.email],
          subject: `New Booking: ${bookingService?.name || "a service"}`,
          html: `
            <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
              <h2 style="color: #16a34a;">New Booking Received!</h2>
              <p>Hi${profTitle ? ` ${profTitle}` : ''},</p>
              <p><strong>${clientName}</strong> has booked <strong>${serviceName}</strong>.</p>
              <div style="background: #f4f4f5; padding: 16px; border-radius: 8px; margin: 16px 0;">
                <p style="margin: 4px 0;"><strong>Date &amp; Time:</strong> ${scheduledAt}</p>
                <p style="margin: 4px 0;"><strong>Duration:</strong> ${duration} minutes</p>
                <p style="margin: 4px 0;"><strong>Amount:</strong> €${amount}</p>
              </div>
              <p>Log in to your dashboard to manage this booking.</p>
            </div>
          `,
        }),
      });
      results.push({ to: "professional", data: await profRes.json() });
    }

    // Email to client
    if (clientUser?.email) {
      const clientRes = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${RESEND_API_KEY}` },
        body: JSON.stringify({
          from: senderEmail,
          to: [clientUser.email],
          subject: `Booking Confirmed: ${bookingService?.name || "a service"}`,
          html: `
            <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
              <h2 style="color: #16a34a;">Booking Confirmed!</h2>
              <p>Hi ${clientName},</p>
              <p>Your booking for <strong>${serviceName}</strong> has been received.</p>
              <div style="background: #f4f4f5; padding: 16px; border-radius: 8px; margin: 16px 0;">
                <p style="margin: 4px 0;"><strong>Date &amp; Time:</strong> ${scheduledAt}</p>
                <p style="margin: 4px 0;"><strong>Duration:</strong> ${duration} minutes</p>
                <p style="margin: 4px 0;"><strong>Amount Paid:</strong> €${amount}</p>
              </div>
              <p>You can view your booking details in your dashboard.</p>
            </div>
          `,
        }),
      });
      results.push({ to: "client", data: await clientRes.json() });
    }

    return new Response(JSON.stringify({ success: true, results }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    console.error("send-booking-email error:", error);
    return new Response(JSON.stringify({ error: "Could not send booking email" }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
