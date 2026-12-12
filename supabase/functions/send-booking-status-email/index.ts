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

const ALLOWED_STATUSES: string[] = ["pending", "confirmed", "completed", "cancelled"];

const statusMessages: Record<string, { subject: string; heading: string; color: string }> = {
  confirmed: { subject: "Booking Confirmed", heading: "Your Booking is Confirmed!", color: "#16a34a" },
  completed: { subject: "Booking Completed", heading: "Your Booking is Complete!", color: "#2563eb" },
  cancelled: { subject: "Booking Cancelled", heading: "Your Booking Has Been Cancelled", color: "#dc2626" },
  pending: { subject: "Booking Updated", heading: "Your Booking Status Has Changed", color: "#ca8a04" },
};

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

    const body = await req.json();
    const bookingId = body?.bookingId;
    if (!bookingId) throw new Error("Missing bookingId");

    const newStatus = ALLOWED_STATUSES.includes(body?.newStatus) ? String(body.newStatus) : "";
    const oldStatus = ALLOWED_STATUSES.includes(body?.oldStatus) ? String(body.oldStatus) : "";
    if (!newStatus) throw new Error("Invalid status");

    const { data: booking } = await supabaseAdmin
      .from("bookings")
      .select("*, services(name, duration_minutes)")
      .eq("id", bookingId)
      .maybeSingle();
    if (!booking) throw new Error("Booking not found");

    // Get client email and name
    const { data: { user: clientUser } } = await supabaseAdmin.auth.admin.getUserById(booking.client_id);
    const { data: clientProfile } = await supabaseAdmin
      .from("profiles")
      .select("full_name")
      .eq("user_id", booking.client_id)
      .maybeSingle();

    if (!clientUser?.email) {
      return new Response(JSON.stringify({ error: "No client email" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    const clientName = esc(clientProfile?.full_name || "there");
    const bookingService = booking.services;
    const rawServiceName = bookingService?.name || "your service";
    const serviceName = esc(rawServiceName);
    const duration = esc(bookingService?.duration_minutes || 60);
    const amount = esc(Number(booking.total_amount ?? 0).toFixed(2));
    const scheduledAt = esc(
      booking.scheduled_at
        ? new Date(booking.scheduled_at).toLocaleString("en-US", {
            weekday: "long", year: "numeric", month: "long", day: "numeric",
            hour: "numeric", minute: "2-digit",
          })
        : "TBD"
    );

    const info = statusMessages[newStatus] || statusMessages.pending;
    const senderEmail = Deno.env.get("SENDER_EMAIL") || "HealthConnect <onboarding@resend.dev>";
    const statusLine = oldStatus ? `${oldStatus} &rarr; ${newStatus}` : newStatus;

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${RESEND_API_KEY}` },
      body: JSON.stringify({
        from: senderEmail,
        to: [clientUser.email],
        subject: `${info.subject}: ${rawServiceName}`,
        html: `
          <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: ${info.color};">${info.heading}</h2>
            <p>Hi ${clientName},</p>
            <p>Your booking for <strong>${serviceName}</strong> has been updated to <strong>${newStatus}</strong>.</p>
            <div style="background: #f4f4f5; padding: 16px; border-radius: 8px; margin: 16px 0;">
              <p style="margin: 4px 0;"><strong>Service:</strong> ${serviceName}</p>
              <p style="margin: 4px 0;"><strong>Date &amp; Time:</strong> ${scheduledAt}</p>
              <p style="margin: 4px 0;"><strong>Duration:</strong> ${duration} minutes</p>
              <p style="margin: 4px 0;"><strong>Amount:</strong> €${amount}</p>
              <p style="margin: 4px 0;"><strong>Status:</strong> ${statusLine}</p>
            </div>
            <p>Log in to your dashboard to view details.</p>
          </div>
        `,
      }),
    });

    const data = await res.json();
    return new Response(JSON.stringify({ success: true, data }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    console.error("send-booking-status-email error:", error);
    return new Response(JSON.stringify({ error: "Could not send status email" }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
