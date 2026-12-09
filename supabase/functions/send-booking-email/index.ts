import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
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

    const { bookingId } = await req.json();
    if (!bookingId) throw new Error("Missing bookingId");

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    // Get booking details
    const { data: booking } = await supabaseAdmin
      .from("bookings")
      .select("*, services(name, duration_minutes)")
      .eq("id", bookingId)
      .single();
    if (!booking) throw new Error("Booking not found");

    // Get professional's user_id and email
    const { data: prof } = await supabaseAdmin
      .from("professional_profiles")
      .select("user_id, title")
      .eq("id", booking.professional_id)
      .single();
    if (!prof) throw new Error("Professional not found");

    const { data: { user: profUser } } = await supabaseAdmin.auth.admin.getUserById(prof.user_id);

    // Get client email and name
    const { data: { user: clientUser } } = await supabaseAdmin.auth.admin.getUserById(booking.client_id);

    const { data: clientProfile } = await supabaseAdmin
      .from("profiles")
      .select("full_name")
      .eq("user_id", booking.client_id)
      .single();

    const clientName = clientProfile?.full_name || "A client";
    const serviceName = (booking as any).services?.name || "a service";
    const duration = (booking as any).services?.duration_minutes || 60;
    const scheduledAt = booking.scheduled_at
      ? new Date(booking.scheduled_at).toLocaleString("en-US", {
          weekday: "long", year: "numeric", month: "long", day: "numeric",
          hour: "numeric", minute: "2-digit",
        })
      : "TBD";

    const senderEmail = Deno.env.get("SENDER_EMAIL") || "HealthConnect <onboarding@resend.dev>";
    const results: any[] = [];

    // Email to professional
    if (profUser?.email) {
      const profRes = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${RESEND_API_KEY}` },
        body: JSON.stringify({
          from: senderEmail,
          to: [profUser.email],
          subject: `New Booking: ${serviceName}`,
          html: `
            <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
              <h2 style="color: #16a34a;">New Booking Received!</h2>
              <p>Hi${prof.title ? ` ${prof.title}` : ''},</p>
              <p><strong>${clientName}</strong> has booked <strong>${serviceName}</strong>.</p>
              <div style="background: #f4f4f5; padding: 16px; border-radius: 8px; margin: 16px 0;">
                <p style="margin: 4px 0;"><strong>Date & Time:</strong> ${scheduledAt}</p>
                <p style="margin: 4px 0;"><strong>Duration:</strong> ${duration} minutes</p>
                <p style="margin: 4px 0;"><strong>Amount:</strong> $${booking.total_amount}</p>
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
          subject: `Booking Confirmed: ${serviceName}`,
          html: `
            <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
              <h2 style="color: #16a34a;">Booking Confirmed!</h2>
              <p>Hi ${clientName},</p>
              <p>Your booking for <strong>${serviceName}</strong> has been received.</p>
              <div style="background: #f4f4f5; padding: 16px; border-radius: 8px; margin: 16px 0;">
                <p style="margin: 4px 0;"><strong>Date & Time:</strong> ${scheduledAt}</p>
                <p style="margin: 4px 0;"><strong>Duration:</strong> ${duration} minutes</p>
                <p style="margin: 4px 0;"><strong>Amount Paid:</strong> $${booking.total_amount}</p>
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
    return new Response(JSON.stringify({ error: (error as Error).message }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
