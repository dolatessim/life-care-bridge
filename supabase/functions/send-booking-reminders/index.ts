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

// Sends 24h and 1h reminder emails for upcoming confirmed bookings.
// Designed to be called every ~15 minutes by the scheduled job, which presents
// the internal caller secret. No other caller may trigger it.
serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 200, headers: corsHeaders });

  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const supabase = createClient(Deno.env.get("SUPABASE_URL") ?? "", serviceKey);

  const bearer = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  const headerSecret = (req.headers.get("x-internal-secret") ?? "").trim();
  let authorized = serviceKey.length > 0 && bearer === serviceKey;
  if (!authorized && headerSecret) {
    const { data: secretRow } = await supabase
      .from("internal_function_secrets")
      .select("value")
      .eq("name", "internal_caller")
      .maybeSingle();
    authorized = !!secretRow?.value && secretRow.value === headerSecret;
  }
  if (!authorized) {
    return new Response(JSON.stringify({ error: "Not authorized" }), {
      status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
    if (!RESEND_API_KEY) throw new Error("RESEND_API_KEY not configured");

    const now = new Date();
    const sent: { bookingId: string; kind: string }[] = [];

    for (const window of [
      { kind: "24h", lower: 23.5 * 3600 * 1000, upper: 24.5 * 3600 * 1000 },
      { kind: "1h", lower: 0.5 * 3600 * 1000, upper: 1.5 * 3600 * 1000 },
    ]) {
      const lower = new Date(now.getTime() + window.lower).toISOString();
      const upper = new Date(now.getTime() + window.upper).toISOString();

      const { data: bookings } = await supabase
        .from("bookings")
        .select("id, client_id, professional_id, scheduled_at, total_amount, services(name, duration_minutes), metadata:notes")
        .gte("scheduled_at", lower)
        .lte("scheduled_at", upper)
        .eq("payment_status", "paid")
        .neq("status", "cancelled");

      if (!bookings) continue;

      for (const b of bookings) {
        // De-dupe via notifications log: type='booking_reminder' with metadata.kind+booking_id
        const { data: existing } = await supabase
          .from("notifications")
          .select("id")
          .eq("type", "booking_reminder")
          .eq("user_id", b.client_id)
          .contains("metadata", { booking_id: b.id, kind: window.kind })
          .limit(1)
          .maybeSingle();
        if (existing) continue;

        const { data: { user: clientUser } } = await supabase.auth.admin.getUserById(b.client_id);
        const { data: clientProfile } = await supabase.from("profiles").select("full_name").eq("user_id", b.client_id).maybeSingle();

        const rawServiceName = b.services?.name || "your booking";
        const serviceName = esc(rawServiceName);
        const when = new Date(b.scheduled_at!).toLocaleString("en-US", {
          weekday: "long", month: "long", day: "numeric",
          hour: "numeric", minute: "2-digit",
        });
        const subject = window.kind === "24h"
          ? `Reminder: ${rawServiceName} tomorrow`
          : `Reminder: ${rawServiceName} in 1 hour`;

        if (clientUser?.email) {
          const senderEmail = Deno.env.get("SENDER_EMAIL") || "HealthConnect <onboarding@resend.dev>";
          await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${RESEND_API_KEY}` },
            body: JSON.stringify({
              from: senderEmail,
              to: [clientUser.email],
              subject,
              html: `
                <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
                  <h2 style="color: #6366f1;">Upcoming Appointment Reminder</h2>
                  <p>Hi ${esc(clientProfile?.full_name || "there")},</p>
                  <p>This is a friendly reminder for your upcoming appointment:</p>
                  <div style="background: #f4f4f5; padding: 16px; border-radius: 8px; margin: 16px 0;">
                    <p style="margin: 4px 0;"><strong>Service:</strong> ${serviceName}</p>
                    <p style="margin: 4px 0;"><strong>When:</strong> ${esc(when)}</p>
                  </div>
                  <p>See you soon!</p>
                </div>`,
            }),
          });
        }

        // Insert in-app notification (also acts as dedupe marker)
        await supabase.from("notifications").insert({
          user_id: b.client_id,
          title: window.kind === "24h" ? "Appointment tomorrow" : "Appointment in 1 hour",
          message: `${rawServiceName} on ${when}`,
          type: "booking_reminder",
          metadata: { booking_id: b.id, kind: window.kind },
        });

        sent.push({ bookingId: b.id, kind: window.kind });
      }
    }

    return new Response(JSON.stringify({ ok: true, sent }), {
      status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("send-booking-reminders error:", err);
    return new Response(JSON.stringify({ error: "Could not send reminders" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
