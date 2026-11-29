// SAN THIT MARKET PRICE
export default {
  async fetch(request) {
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    };

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: corsHeaders
      });
    }

    const feedUrl = "https://wruanncqpkkgbtqbwfdi.supabase.co/functions/v1/san-thit-feed";

    try {
      const response = await fetch(feedUrl);

      if (!response.ok) {
        return new Response("Supabase connection failed", {
          status: 502,
          headers: corsHeaders
        });
      }

      const data = await response.json();

      return new Response(JSON.stringify(data), {
        status: 200,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store"
        }
      });
    } catch (error) {
      return new Response("Connection error", {
        status: 502,
        headers: corsHeaders
      });
    }
  }
};
