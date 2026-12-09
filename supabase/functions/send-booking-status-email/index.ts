import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const statusMessages: Record<string, { subject: string; heading: string; color: string }> = {
  confirmed: { subject: "Booking Confirmed", heading: "Your Booking is Confirmed!", color: "#16a34a" },
  completed: { subject: "Booking Completed", heading: "Your Booking is Complete!", color: "#2563eb" },
  cancelled: { subject: "Booking Cancelled", heading: "Your Booking Has Been Cancelled", color: "#dc2626" },
  pending: { subject: "Booking Updated", heading: "Your Booking Status Has Changed", color: "#ca8a04" },
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
    if (!RESEND_API_KEY) {
      return new Response(JSON.stringify({ error: "Email service not configured" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    const { bookingId, newStatus, oldStatus } = await req.json();
    if (!bookingId || !newStatus) throw new Error("Missing bookingId or newStatus");

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const { data: booking } = await supabaseAdmin
      .from("bookings")
      .select("*, services(name, duration_minutes)")
      .eq("id", bookingId)
      .single();
    if (!booking) throw new Error("Booking not found");

    // Get client email and name
    const { data: { user: clientUser } } = await supabaseAdmin.auth.admin.getUserById(booking.client_id);
    const { data: clientProfile } = await supabaseAdmin
      .from("profiles")
      .select("full_name")
      .eq("user_id", booking.client_id)
      .single();

    if (!clientUser?.email) {
      return new Response(JSON.stringify({ error: "No client email" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    const clientName = clientProfile?.full_name || "there";
    const serviceName = (booking as any).services?.name || "your service";
    const duration = (booking as any).services?.duration_minutes || 60;
    const scheduledAt = booking.scheduled_at
      ? new Date(booking.scheduled_at).toLocaleString("en-US", {
          weekday: "long", year: "numeric", month: "long", day: "numeric",
          hour: "numeric", minute: "2-digit",
        })
      : "TBD";

    const info = statusMessages[newStatus] || statusMessages.pending;
    const senderEmail = Deno.env.get("SENDER_EMAIL") || "HealthConnect <onboarding@resend.dev>";

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${RESEND_API_KEY}` },
      body: JSON.stringify({
        from: senderEmail,
        to: [clientUser.email],
        subject: `${info.subject}: ${serviceName}`,
        html: `
          <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: ${info.color};">${info.heading}</h2>
            <p>Hi ${clientName},</p>
            <p>Your booking for <strong>${serviceName}</strong> has been updated to <strong>${newStatus}</strong>.</p>
            <div style="background: #f4f4f5; padding: 16px; border-radius: 8px; margin: 16px 0;">
              <p style="margin: 4px 0;"><strong>Service:</strong> ${serviceName}</p>
              <p style="margin: 4px 0;"><strong>Date & Time:</strong> ${scheduledAt}</p>
              <p style="margin: 4px 0;"><strong>Duration:</strong> ${duration} minutes</p>
              <p style="margin: 4px 0;"><strong>Amount:</strong> $${booking.total_amount}</p>
              <p style="margin: 4px 0;"><strong>Status:</strong> ${oldStatus} → ${newStatus}</p>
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
    return new Response(JSON.stringify({ error: (error as Error).message }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
