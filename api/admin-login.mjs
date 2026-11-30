import { createHmac } from "node:crypto";

const SUPABASE_URL = "https://wruanncqpkkgbtqbwfdi.supabase.co";
const PUBLISHABLE_KEY =
  "sb_publishable_qgxMdGRbOsd264LkMyapQw_ycduq1au";

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const {
    ADMIN_PIN,
    ADMIN_EMAIL,
    ADMIN_PASSWORD,
    SUPABASE_SECRET_KEY
  } = process.env;

  if (
    !ADMIN_PIN ||
    !ADMIN_EMAIL ||
    !ADMIN_PASSWORD ||
    !SUPABASE_SECRET_KEY
  ) {
    return res.status(500).json({
      error: "Server environment variables missing"
    });
  }

  const pin = String(req.body?.pin || "");

  if (!/^\d{6}$/.test(pin)) {
    return res.status(400).json({
      error: "Enter a 6-digit PIN"
    });
  }

  const ip = String(
    req.headers["x-forwarded-for"] || "unknown"
  ).split(",")[0].trim();

  const ipKey = createHmac("sha256", SUPABASE_SECRET_KEY)
    .update(ip)
    .digest("hex");

  const dbHeaders = {
    apikey: SUPABASE_SECRET_KEY,
    "Content-Type": "application/json"
  };

  try {
    const since = new Date(
      Date.now() - 15 * 60 * 1000
    ).toISOString();

    const checkUrl = new URL(
      `${SUPABASE_URL}/rest/v1/admin_login_attempts`
    );

    checkUrl.searchParams.set("ip_key", `eq.${ipKey}`);
    checkUrl.searchParams.set("success", "eq.false");
    checkUrl.searchParams.set("attempted_at", `gte.${since}`);
    checkUrl.searchParams.set("select", "id");

    const check = await fetch(checkUrl, {
      headers: dbHeaders
    });

    if (!check.ok) {
      throw new Error("Rate limit check failed");
    }

    const attempts = await check.json();

    if (attempts.length >= 5) {
      return res.status(429).json({
        error: "Too many attempts. Try again in 15 minutes."
      });
    }

    const logResponse = await fetch(
      `${SUPABASE_URL}/rest/v1/admin_login_attempts`,
      {
        method: "POST",
        headers: {
          ...dbHeaders,
          Prefer: "return=representation"
        },
        body: JSON.stringify({
          ip_key: ipKey,
          success: false
        })
      }
    );

    if (!logResponse.ok) {
      throw new Error("Could not record login attempt");
    }

    const logged = await logResponse.json();
    const attemptId = logged[0]?.id;

    if (pin !== ADMIN_PIN) {
      return res.status(401).json({
        error: "Incorrect PIN"
      });
    }

    const login = await fetch(
      `${SUPABASE_URL}/auth/v1/token?grant_type=password`,
      {
        method: "POST",
        headers: {
          apikey: PUBLISHABLE_KEY,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          email: ADMIN_EMAIL,
          password: ADMIN_PASSWORD
        })
      }
    );

    const session = await login.json();

    if (!login.ok) {
      return res.status(401).json({
        error: "Admin authentication failed"
      });
    }

    if (attemptId) {
      await fetch(
        `${SUPABASE_URL}/rest/v1/admin_login_attempts?id=eq.${attemptId}`,
        {
          method: "PATCH",
          headers: dbHeaders,
          body: JSON.stringify({ success: true })
        }
      );
    }

    return res.status(200).json({
      access_token: session.access_token,
      refresh_token: session.refresh_token,
      token_type: session.token_type,
      expires_in: session.expires_in,
      user: session.user
    });

  } catch (error) {
    return res.status(500).json({
      error: "Login service error"
    });
  }
}
