import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// Errors whose message is safe to show the caller. Anything else is reported as a
// generic failure so internal database / Stripe detail never leaks to the browser.
class ClientError extends Error {}

// UUID v4 regex
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 405,
    });
  }

  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_ANON_KEY") ?? ""
  );

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new ClientError("Missing authorization header");
    const token = authHeader.replace("Bearer ", "");
    const { data } = await supabaseClient.auth.getUser(token);
    const user = data.user;
    if (!user?.email) throw new ClientError("User not authenticated");

    const body = await req.json();
    const { serviceId, price, scheduledAt, nif, billingName, healthDataConsent } = body;

    // Optional Portuguese NIF (9 digits with check digit)
    let clientNif: string | null = null;
    if (nif !== undefined && nif !== null && String(nif).trim() !== "") {
      const n = String(nif).replace(/\s/g, "");
      if (!/^[125689]\d{8}$/.test(n)) throw new ClientError("Invalid NIF");
      let sum = 0;
      for (let i = 0; i < 8; i++) sum += Number(n[i]) * (9 - i);
      const check = 11 - (sum % 11);
      if ((check >= 10 ? 0 : check) !== Number(n[8])) throw new ClientError("Invalid NIF");
      clientNif = n;
    }
    const cleanBillingName = typeof billingName === "string" ? billingName.trim().slice(0, 150) : null;
    if (healthDataConsent !== true) throw new ClientError("Health data consent is required to book");

    // Validate serviceId is a UUID
    if (!serviceId || typeof serviceId !== "string" || !UUID_RE.test(serviceId)) {
      throw new ClientError("Invalid serviceId");
    }
    // Validate price is a positive number
    const totalAmount = parseFloat(price);
    if (isNaN(totalAmount) || totalAmount <= 0 || totalAmount > 100000) {
      throw new ClientError("Invalid price");
    }
    // Validate scheduledAt is a valid ISO date in the future
    if (!scheduledAt || typeof scheduledAt !== "string") {
      throw new ClientError("Missing scheduledAt - please select a date and time");
    }
    const scheduledDate = new Date(scheduledAt);
    if (isNaN(scheduledDate.getTime())) {
      throw new ClientError("Invalid scheduledAt date format");
    }
    if (scheduledDate <= new Date()) {
      throw new ClientError("Cannot book a time in the past");
    }

    const platformFee = totalAmount * 0.20;

    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
      apiVersion: "2025-08-27.basil",
    });

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    // Get service details and verify price matches
    const { data: svc } = await supabaseAdmin
      .from("services")
      .select("professional_id, duration_minutes, price, is_active, is_online, sessions_count")
      .eq("id", serviceId)
      .single();
    if (!svc) throw new ClientError("Service not found");
    if (!svc.is_active) throw new ClientError("This service is no longer available");

    // Server-side price verification - don't trust client price
    const serverPrice = Number(svc.price);
    if (Math.abs(serverPrice - totalAmount) > 0.01) {
      throw new ClientError("Price mismatch - please refresh and try again");
    }

    const { data: prof } = await supabaseAdmin
      .from("professional_profiles")
      .select("stripe_account_id, stripe_onboarding_complete")
      .eq("id", svc.professional_id)
      .single();
    if (!prof?.stripe_account_id || !prof.stripe_onboarding_complete) {
      throw new ClientError("This professional has not completed payment setup yet");
    }

    // Prevent self-booking
    const { data: profProfile } = await supabaseAdmin
      .from("professional_profiles")
      .select("user_id")
      .eq("id", svc.professional_id)
      .single();
    if (profProfile?.user_id === user.id) {
      throw new ClientError("You cannot book your own service");
    }

    // Check for scheduling conflicts
    const requestedStart = new Date(scheduledAt);
    const requestedEnd = new Date(requestedStart.getTime() + (svc.duration_minutes || 60) * 60000);

    const { data: existingBookings } = await supabaseAdmin
      .from("bookings")
      .select("scheduled_at, services(duration_minutes)")
      .eq("professional_id", svc.professional_id)
      .not("status", "eq", "cancelled")
      .not("scheduled_at", "is", null);

    if (existingBookings) {
      for (const booking of existingBookings) {
        const bStart = new Date(booking.scheduled_at!);
        const bDuration = booking.services?.duration_minutes || 60;
        const bEnd = new Date(bStart.getTime() + bDuration * 60000);
        
        if (requestedStart < bEnd && requestedEnd > bStart) {
          throw new ClientError("This time slot is already booked. Please choose a different time.");
        }
      }
    }

    // Check for blocked times
    const { data: blockedTimes } = await supabaseAdmin
      .from("blocked_times")
      .select("start_time, end_time")
      .eq("professional_id", svc.professional_id);

    if (blockedTimes) {
      for (const bt of blockedTimes) {
        const bStart = new Date(bt.start_time);
        const bEnd = new Date(bt.end_time);
        
        if (requestedStart < bEnd && requestedEnd > bStart) {
          throw new ClientError("This time slot is unavailable. The professional has blocked this time.");
        }
      }
    }

    // Check working hours
    const { data: workingHoursData } = await supabaseAdmin
      .from("working_hours")
      .select("day_of_week, start_time, end_time, is_enabled")
      .eq("professional_id", svc.professional_id);

    if (workingHoursData && workingHoursData.length > 0) {
      // Working hours are stored as local (Europe/Lisbon) wall-clock times.
      const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Europe/Lisbon",
        weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false,
      }).formatToParts(requestedStart);
      const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
      const dayMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
      const dayOfWeek = dayMap[get("weekday")] ?? requestedStart.getUTCDay();
      const wh = workingHoursData.find((h) => h.day_of_week === dayOfWeek);
      
      if (!wh || !wh.is_enabled) {
        throw new ClientError("The professional is not available on this day.");
      }

      const reqTimeStr = `${get("hour")}:${get("minute")}`;
      
      const whStart = wh.start_time.slice(0, 5);
      const whEnd = wh.end_time.slice(0, 5);
      
      if (reqTimeStr < whStart || reqTimeStr >= whEnd) {
        throw new ClientError("This time is outside the professional's working hours.");
      }
    }

    // Find or create customer
    const customers = await stripe.customers.list({ email: user.email, limit: 1 });
    let customerId;
    if (customers.data.length > 0) {
      customerId = customers.data[0].id;
    }

    const origin = req.headers.get("origin") || "http://localhost:3000";

    const sessionParams: Record<string, unknown> = {
      customer: customerId,
      customer_email: customerId ? undefined : user.email,
      // Portuguese market: prices are charged in EUR, which MB WAY and
      // Multibanco require as the presentment currency.
      currency: "eur",
      line_items: [
        {
          price_data: {
            currency: "eur",
            product_data: {
              name: "Health Service Booking",
              // Don't expose service ID in product description
            },
            unit_amount: Math.round(serverPrice * 100),
          },
          quantity: 1,
        },
      ],
      mode: "payment",
      payment_intent_data: {
        application_fee_amount: Math.round(platformFee * 100),
        transfer_data: {
          destination: prof.stripe_account_id,
        },
      },
      success_url: `${origin}/payment-success`,
      cancel_url: `${origin}/services/${serviceId}`,
      metadata: {
        service_id: serviceId,
        user_id: user.id,
        platform_fee: platformFee.toFixed(2),
        base_price: serverPrice.toFixed(2),
        scheduled_at: scheduledAt,
      },
    };

    // Portuguese local payment methods. MB WAY confirms instantly; Multibanco
    // generates an ATM/homebanking reference and confirms asynchronously
    // (handled by the stripe-webhook function).
    const PT_METHODS = ["card", "mb_way", "multibanco"];

    let session;
    try {
      session = await stripe.checkout.sessions.create({
        ...sessionParams,
        payment_method_types: PT_METHODS,
      } as Stripe.Checkout.SessionCreateParams);
    } catch (e) {
      // If MB WAY / Multibanco aren't activated on the Stripe account yet,
      // fall back to whatever methods the account has enabled.
      console.error("Checkout with PT payment methods failed, falling back:", (e as Error).message);
      session = await stripe.checkout.sessions.create(sessionParams as Stripe.Checkout.SessionCreateParams);
    }

    // Create booking record
    const { data: bookingRecord } = await supabaseAdmin.from("bookings").insert({
      client_id: user.id,
      service_id: serviceId,
      professional_id: svc.professional_id,
      total_amount: serverPrice,
      platform_fee: platformFee,
      payment_intent_id: session.id,
      payment_status: "pending",
      status: "pending",
      scheduled_at: scheduledAt,
      client_nif: clientNif,
      billing_name: cleanBillingName || null,
      is_online: !!svc.is_online,
      sessions_total: svc.sessions_count || 1,
      health_data_consent_at: new Date().toISOString(),
    }).select("id").single();

    // Send email notification (fire-and-forget)
    if (bookingRecord) {
      const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
      const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
      fetch(`${supabaseUrl}/functions/v1/send-booking-email`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${serviceKey}`,
        },
        body: JSON.stringify({ bookingId: bookingRecord.id }),
      }).catch(() => {});
    }

    return new Response(JSON.stringify({ url: session.url }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    console.error("create-checkout error:", error);
    const isClientError = error instanceof ClientError;
    return new Response(
      JSON.stringify({
        error: isClientError
          ? (error as Error).message
          : "We could not start the checkout. Please try again.",
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: isClientError ? 400 : 500,
      }
    );
  }
});
