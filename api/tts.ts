export const config = {
  runtime: "edge",
};

const ALLOWED_ORIGINS = new Set([
  "https://purelearn.vigilance.rw",
  "https://www.purelearn.vigilance.rw",
  "https://api.purelearn.vigilance.rw",
  "https://purelearn.ai",
  "https://www.purelearn.ai",
  "http://localhost:8080",
  "http://127.0.0.1:8080",
]);

const VALID_VOICES = new Set([
  "Kore",
  "Puck",
  "Fenrir",
  "Aoede",
  "Zephyr",
  "Charon",
  "Leda",
  "Orus",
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

async function resolveServerGeminiKey(): Promise<{ key: string; source: "db" | "env" | "none" }> {
  const now = Date.now();
  if (cachedServerDbKey && now - cachedServerDbKeyAt < SERVER_KEY_TTL_MS) {
    return { key: cachedServerDbKey, source: "db" };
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
          return { key: cachedServerDbKey, source: "db" };
        }
      }
    } catch {
      // Fall back to server env key
    }
  }

  const envKey = (process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY || "").trim();
  return envKey ? { key: envKey, source: "env" } : { key: "", source: "none" };
}

function base64ToBytes(base64: string): Uint8Array {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

/**
 * Wraps raw 16-bit signed little-endian mono PCM (24 kHz from Gemini TTS)
 * in a standard 44-byte RIFF/WAVE header so browsers can play it natively.
 */
function pcmToWav(pcmBytes: Uint8Array, sampleRate = 24000, channels = 1, bitsPerSample = 16): Uint8Array {
  const byteRate = (sampleRate * channels * bitsPerSample) / 8;
  const blockAlign = (channels * bitsPerSample) / 8;
  const dataSize = pcmBytes.byteLength;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeAscii = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeAscii(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(8, "WAVE");
  writeAscii(12, "fmt ");
  view.setUint32(16, 16, true); // PCM subchunk size
  view.setUint16(20, 1, true); // AudioFormat = PCM
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeAscii(36, "data");
  view.setUint32(40, dataSize, true);

  new Uint8Array(buffer, 44).set(pcmBytes);
  return new Uint8Array(buffer);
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
    const body = (await req.json()) as {
      text?: string;
      voiceName?: string;
      stylePrompt?: string;
      model?: string;
      speakers?: Array<{ speaker: string; voiceName: string }>;
      turns?: Array<{ speaker: string; text: string }>;
    };

    const rawText = String(body?.text || "").trim();
    const rawTurns = Array.isArray(body?.turns)
      ? body.turns
          .filter((t) => t && typeof t.text === "string" && t.text.trim())
          .map((t) => ({
            speaker: String(t.speaker || "Host").trim().slice(0, 32),
            text: String(t.text).trim().slice(0, 2000),
          }))
      : [];

    if (!rawText && rawTurns.length === 0) {
      return new Response(JSON.stringify({ error: "Text is required for speech synthesis." }), {
        status: 400,
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }

    // Allow full multi-speaker podcast transcript in a single API call
    const text = (rawText || rawTurns.map((t) => `${t.speaker}: ${t.text}`).join("\n")).slice(0, 14000);
    const requestedVoice = String(body?.voiceName || "Aoede").trim();
    const voiceName = VALID_VOICES.has(requestedVoice) ? requestedVoice : "Aoede";

    const multiSpeakers = Array.isArray(body?.speakers)
      ? body.speakers
          .filter((s) => s && typeof s.speaker === "string" && s.speaker.trim())
          .slice(0, 2)
          .map((s) => ({
            speaker: s.speaker.trim().slice(0, 32),
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: VALID_VOICES.has(String(s.voiceName || "").trim())
                  ? String(s.voiceName).trim()
                  : "Aoede",
              },
            },
          }))
      : [];

    const speechConfig =
      multiSpeakers.length === 2
        ? { multiSpeakerVoiceConfig: { speakerVoiceConfigs: multiSpeakers } }
        : { voiceConfig: { prebuiltVoiceConfig: { voiceName } } };

    // Always resolve Gemini API key strictly on the server (DB system_settings first, then server env)
    const { key: apiKey, source: keySource } = await resolveServerGeminiKey();

    if (!apiKey) {
      return new Response(JSON.stringify({ error: "TTS API key is not configured on server.", keySource }), {
        status: 500,
        headers: { ...cors, "Content-Type": "application/json", "X-Key-Source": keySource },
      });
    }

    const MODEL_RE = /^[a-zA-Z0-9._-]{3,64}$/;
    const reqModel = typeof body?.model === "string" && MODEL_RE.test(body.model.trim()) ? body.model.trim() : "";
    const envModel = (process.env.GEMINI_TTS_MODEL || process.env.VITE_GEMINI_TTS_MODEL || "").trim();
    const ttsModels = Array.from(
      new Set(
        [
          reqModel,
          MODEL_RE.test(envModel) ? envModel : "",
          "gemini-3.8-flash-tts",
          "gemini-2.5-flash-preview-tts",
          "gemini-2.5-pro-preview-tts",
        ].filter(Boolean),
      ),
    );
    let base64Audio: string | undefined;
    let mimeType = "";
    let winningModel = "";
    let lastStatus = 502;
    let lastDetail = "";
    const attempts: Array<{ model: string; status: number; reason: string }> = [];
    const requestStartedAt = Date.now();

    for (const ttsModel of ttsModels) {
      // Leave headroom under Vercel Edge's 25s response ceiling
      const elapsed = Date.now() - requestStartedAt;
      const remainingMs = 22_000 - elapsed;
      if (remainingMs < 3_000) break;

      const upstreamUrl = `https://generativelanguage.googleapis.com/v1beta/models/${ttsModel}:generateContent?key=${encodeURIComponent(apiKey)}`;

      // gemini-3.* TTS models require speech_metadata.speaker on each part for multi-speaker audio
      const isGemini3Tts = /^gemini-3/i.test(ttsModel);
      const partsPayload =
        multiSpeakers.length === 2 && isGemini3Tts && rawTurns.length > 0
          ? rawTurns.map((t) => ({
              text: t.text,
              speech_metadata: { speaker: t.speaker },
            }))
          : [{ text }];

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), Math.min(20_000, remainingMs));
      let upstreamRes: Response;
      try {
        upstreamRes = await fetch(upstreamUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            contents: [
              {
                role: "user",
                parts: partsPayload,
              },
            ],
            generationConfig: {
              responseModalities: ["AUDIO"],
              speechConfig,
            },
          }),
        });
      } catch (err) {
        clearTimeout(timeoutId);
        const isTimeout = err instanceof Error && err.name === "AbortError";
        lastStatus = isTimeout ? 504 : 502;
        lastDetail = isTimeout ? "Upstream TTS timed out" : "Upstream TTS network error";
        attempts.push({ model: ttsModel, status: lastStatus, reason: lastDetail });
        continue;
      }
      clearTimeout(timeoutId);

      if (!upstreamRes.ok) {
        lastStatus = upstreamRes.status;
        const errText = await upstreamRes.text().catch(() => "");
        lastDetail = errText.slice(0, 600);
        let reason = errText.slice(0, 220);
        try {
          const parsed = JSON.parse(errText) as { error?: { message?: string } };
          if (parsed?.error?.message) reason = parsed.error.message.slice(0, 320);
        } catch {
          // keep raw snippet
        }
        attempts.push({ model: ttsModel, status: upstreamRes.status, reason });
        continue;
      }

      const json = (await upstreamRes.json()) as {
        candidates?: Array<{
          content?: {
            parts?: Array<{
              inlineData?: { mimeType?: string; data?: string };
            }>;
          };
        }>;
      };

      const audioPart = json.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
      if (audioPart?.inlineData?.data) {
        base64Audio = audioPart.inlineData.data;
        mimeType = (audioPart.inlineData.mimeType || "").toLowerCase();
        winningModel = ttsModel;
        break;
      }
    }

    if (!base64Audio) {
      return new Response(
        JSON.stringify({ error: "Neural TTS generation failed.", keySource, attempts, detail: lastDetail }),
        {
          status: lastStatus,
          headers: { ...cors, "Content-Type": "application/json", "X-Key-Source": keySource },
        },
      );
    }

    const rawBytes = base64ToBytes(base64Audio);

    // If upstream returned raw PCM (audio/L16 or audio/pcm), wrap in WAV header
    let outputBytes: Uint8Array = rawBytes;
    let outContentType = "audio/wav";

    if (mimeType.includes("pcm") || mimeType.includes("l16") || !mimeType.includes("wav")) {
      const rateMatch = mimeType.match(/rate=(\d+)/);
      const sampleRate = rateMatch ? Number(rateMatch[1]) || 24000 : 24000;
      if (mimeType.includes("mp3") || mimeType.includes("mpeg")) {
        outContentType = "audio/mpeg";
      } else if (mimeType.includes("ogg")) {
        outContentType = "audio/ogg";
      } else {
        outputBytes = pcmToWav(rawBytes, sampleRate, 1, 16);
        outContentType = "audio/wav";
      }
    }

    const bodyBuffer =
      outputBytes.byteOffset === 0 && outputBytes.byteLength === outputBytes.buffer.byteLength
        ? (outputBytes.buffer as ArrayBuffer)
        : (outputBytes.buffer.slice(
            outputBytes.byteOffset,
            outputBytes.byteOffset + outputBytes.byteLength,
          ) as ArrayBuffer);

    return new Response(bodyBuffer, {
      status: 200,
      headers: {
        ...cors,
        "Content-Type": outContentType,
        "Cache-Control": "private, max-age=3600",
        "X-TTS-Model": winningModel,
        "X-Key-Source": keySource,
        "Access-Control-Expose-Headers": "X-TTS-Model, X-Key-Source",
      },
    });
  } catch {
    return new Response(JSON.stringify({ error: "Neural TTS gateway error." }), {
      status: 502,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }
}
