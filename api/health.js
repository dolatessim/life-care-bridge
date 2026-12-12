import { createClient } from "@supabase/supabase-js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "GET") {
    return res.status(405).json({
      status: "error",
      message: "Method not allowed",
    });
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return res.status(503).json({
      status: "unhealthy",
      application: "ok",
      supabase: "not_configured",
      timestamp: new Date().toISOString(),
    });
  }

  try {
    const supabase = createClient(supabaseUrl, supabaseKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    const { error } = await supabase
      .from("profiles")
      .select("id")
      .limit(1)
      .abortSignal(AbortSignal.timeout(10000));

    if (error) {
      throw new Error(error.message);
    }

    return res.status(200).json({
      status: "healthy",
      application: "ok",
      supabase: "connected",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Health check failed:", error.message);

    return res.status(503).json({
      status: "unhealthy",
      application: "ok",
      supabase: "unavailable",
      timestamp: new Date().toISOString(),
    });
  }
}
