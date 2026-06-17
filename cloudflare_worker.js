export default {
  async fetch(request, env) {
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, HEAD, POST, PUT, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    const url = new URL(request.url);

    try {
      let response;

      if (url.pathname === "/oauth/token") {
        const formData = await request.formData();
        const params = new URLSearchParams();
        for (const [key, value] of formData.entries()) {
          params.append(key, value);
        }
        // Secret injetado apenas no servidor — nunca exposto no frontend
        params.set("client_secret", env.CLIENT_SECRET);

        response = await fetch("https://api.mercadolibre.com/oauth/token", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: params.toString()
        });
      } else {
        const targetUrl = "https://api.mercadolibre.com" + url.pathname + url.search;

        // Repassa apenas os headers necessários (evita problemas com
        // multipart/form-data e Content-Length desatualizados)
        const fwdHeaders = new Headers();
        const auth = request.headers.get("Authorization");
        const ctype = request.headers.get("Content-Type");
        if (auth) fwdHeaders.set("Authorization", auth);
        if (ctype) fwdHeaders.set("Content-Type", ctype);

        const modifiedRequest = new Request(targetUrl, {
          method: request.method,
          headers: fwdHeaders,
          body: (request.method !== "GET" && request.method !== "HEAD") ? request.body : null
        });

        response = await fetch(modifiedRequest);
      }

      const newResponse = new Response(response.body, response);
      for (const [key, value] of Object.entries(corsHeaders)) {
        newResponse.headers.set(key, value);
      }
      return newResponse;

    } catch (err) {
      return new Response(JSON.stringify({ error: err.message }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }
  }
};
