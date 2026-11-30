const SUPABASE_ORIGIN = "https://wruanncqpkkgbtqbwfdi.supabase.co";

const PUBLISHABLE_KEY = "sb_publishable_qgxMdGRbOsd264LkMyapQw_ycduq1au";

export default {
  async fetch(request) {
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "apikey, Authorization, Content-Type, X-Client-Info, Prefer, Accept, Accept-Profile, Content-Profile",
      "Access-Control-Max-Age": "86400"
    };

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: corsHeaders
      });
    }

    const incoming = new URL(request.url);
    const prefix = "/api/supabase/";

    if (!incoming.pathname.startsWith(prefix)) {
      return new Response("Not found", {
        status: 404,
        headers: corsHeaders
      });
    }

    const upstreamPath = incoming.pathname.slice(prefix.length);

    if (
      !upstreamPath.startsWith("auth/v1/") &&
      !upstreamPath.startsWith("rest/v1/")
    ) {
      return new Response("Not found", {
        status: 404,
        headers: corsHeaders
      });
    }

    const upstreamUrl = new URL(
      upstreamPath + incoming.search,
      SUPABASE_ORIGIN
    );

    const headers = new Headers(request.headers);
    headers.delete("host");
    headers.delete("content-length");

    if (!headers.has("apikey")) {
      headers.set("apikey", PUBLISHABLE_KEY);
    }

    const method = request.method.toUpperCase();

    const body =
      method === "GET" || method === "HEAD"
        ? undefined
        : await request.arrayBuffer();

    try {
      const upstream = await fetch(upstreamUrl.toString(), {
        method,
        headers,
        body,
        redirect: "manual"
      });

      const responseHeaders = new Headers(upstream.headers);

      for (const [key, value] of Object.entries(corsHeaders)) {
        responseHeaders.set(key, value);
      }

      return new Response(upstream.body, {
        status: upstream.status,
        headers: responseHeaders
      });

    } catch (error) {
      return new Response(
        JSON.stringify({
          error: "Supabase proxy connection failed"
        }),
        {
          status: 502,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json; charset=utf-8"
          }
        }
      );
    }
  }
};
