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
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    Vary: "Origin",
  };
}

let cachedServerDbKey: string | null = null;
let cachedServerDbKeyAt = 0;
const SERVER_KEY_TTL_MS = 10 * 60_000;

async function resolveServerGeminiKey(): Promise<string> {
  const now = Date.now();
  if (cachedServerDbKey && now - cachedServerDbKeyAt < SERVER_KEY_TTL_MS) {
    return cachedServerDbKey;
  }

  const sbUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "").trim();
  const sbKey = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    ""
  ).trim();

  if (sbUrl && sbKey) {
    try {
      const r = await fetch(
        `${sbUrl.replace(/\/$/, "")}/rest/v1/system_settings?select=key,value&key=in.(gemini_api_key,system_api_key)`,
        {
          headers: {
            apikey: sbKey,
            Authorization: `Bearer ${sbKey}`,
          },
        },
      );
      if (r.ok) {
        const rows = (await r.json()) as Array<{ key?: string; value?: string }>;
        const found = Array.isArray(rows)
          ? rows.find((row) => row?.value && String(row.value).trim())
          : null;
        if (found?.value) {
          cachedServerDbKey = String(found.value).trim();
          cachedServerDbKeyAt = now;
          return cachedServerDbKey;
        }
      }
    } catch {
      // Fall back to server env key
    }
  }

  return (process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY || "").trim();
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

    // Always resolve Gemini API key strictly on the server (DB system_settings first, then server env)
    const apiKey = await resolveServerGeminiKey();

    if (!apiKey) {
      return new Response(JSON.stringify({ error: "AI service API key is not configured on server." }), {
        status: 500,
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }

    const fallbackChain = Array.from(
      new Set([
        model,
        "gemini-3.5-flash",
        "gemini-3.5-flash-lite",
        "gemini-2.5-flash",
        "gemini-2.5-flash-lite",
        "gemini-flash-lite-latest",
      ]),
    );

    let lastRes: Response | null = null;

    for (let i = 0; i < fallbackChain.length; i++) {
      const candidate = fallbackChain[i];
      const upstreamUrl = stream
        ? `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(candidate)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(apiKey)}`
        : `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(candidate)}:generateContent?key=${encodeURIComponent(apiKey)}`;

      const upstreamRes = await fetch(upstreamUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (upstreamRes.ok) {
        if (stream && upstreamRes.body) {
          return new Response(upstreamRes.body, {
            status: upstreamRes.status,
            headers: {
              ...cors,
              "Content-Type": "text/event-stream; charset=utf-8",
              "Cache-Control": "no-cache, no-transform",
              "X-AI-Model": candidate,
            },
          });
        }

        const responseText = await upstreamRes.text();
        return new Response(responseText, {
          status: upstreamRes.status,
          headers: {
            ...cors,
            "Content-Type": "application/json; charset=utf-8",
            "X-AI-Model": candidate,
          },
        });
      }

      lastRes = upstreamRes;
      // Fail over seamlessly on overloaded (503), rate-limited (429), or unavailable (404) models
      if (upstreamRes.status !== 503 && upstreamRes.status !== 429 && upstreamRes.status !== 404) {
        break;
      }
      if (i < fallbackChain.length - 1) {
        await new Promise((r) => setTimeout(r, 250));
      }
    }

    const responseText = lastRes ? await lastRes.text() : JSON.stringify({ error: "AI gateway unavailable." });
    return new Response(responseText, {
      status: lastRes?.status || 503,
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
