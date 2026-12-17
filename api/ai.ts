export const config = {
  runtime: "edge",
};

const MODEL_RE = /^[a-zA-Z0-9._-]{3,64}$/;
const ALLOWED_ORIGINS = new Set([
  "https://purelearn.vigilance.rw",
  "https://www.purelearn.vigilance.rw",
  "https://api.purelearn.vigilance.rw",
  "https://purelearn.ai",
  "https://www.purelearn.ai",
  "http://localhost:8080",
  "http://127.0.0.1:8080",
]);

function corsHeadersFor(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") || "";
  const allowedOrigin = ALLOWED_ORIGINS.has(origin) ? origin : "https://purelearn.vigilance.rw";
  return {
    "Access-Control-Allow-Origin": allowedOrigin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Custom-AI-Key",
    Vary: "Origin",
  };
}

export default async function handler(req: Request) {
  const cors = corsHeadersFor(req);

  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: cors });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }

  try {
    const body = await req.json();
    const model = String(body?.model || "gemini-3.5-flash").trim();
    const stream = Boolean(body?.stream);
    const payload = body?.payload;

    if (!MODEL_RE.test(model) || !payload || typeof payload !== "object") {
      return new Response(JSON.stringify({ error: "Invalid AI request payload." }), {
        status: 400,
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }

    const customKey = (req.headers.get("x-custom-ai-key") || "").trim();
    const apiKey =
      customKey ||
      (process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY || "").trim();

    if (!apiKey) {
      return new Response(JSON.stringify({ error: "AI service API key is not configured on server." }), {
        status: 500,
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }

    const upstreamUrl = stream
      ? `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(apiKey)}`
      : `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const upstreamRes = await fetch(upstreamUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (stream && upstreamRes.ok && upstreamRes.body) {
      return new Response(upstreamRes.body, {
        status: upstreamRes.status,
        headers: {
          ...cors,
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
        },
      });
    }

    const responseText = await upstreamRes.text();
    return new Response(responseText, {
      status: upstreamRes.status,
      headers: {
        ...cors,
        "Content-Type": "application/json; charset=utf-8",
      },
    });
  } catch {
    return new Response(JSON.stringify({ error: "AI gateway request failed." }), {
      status: 502,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }
}
