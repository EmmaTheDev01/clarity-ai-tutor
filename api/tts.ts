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
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Custom-AI-Key",
    Vary: "Origin",
  };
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
    };

    const rawText = String(body?.text || "").trim();
    if (!rawText) {
      return new Response(JSON.stringify({ error: "Text is required for speech synthesis." }), {
        status: 400,
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }

    // Allow full multi-speaker podcast transcript in a single API call (18x fewer quota requests!)
    const text = rawText.slice(0, 14000);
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

    const customKey = (req.headers.get("x-custom-ai-key") || "").trim();
    const apiKey =
      customKey ||
      (process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY || "").trim();

    if (!apiKey) {
      return new Response(JSON.stringify({ error: "TTS API key is not configured on server." }), {
        status: 500,
        headers: { ...cors, "Content-Type": "application/json" },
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

    for (const ttsModel of ttsModels) {
      const upstreamUrl = `https://generativelanguage.googleapis.com/v1beta/models/${ttsModel}:generateContent?key=${encodeURIComponent(apiKey)}`;

      const upstreamRes = await fetch(upstreamUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          // Send ONLY the clean spoken text so the TTS model never reads instructions aloud
          contents: [
            {
              role: "user",
              parts: [{ text }],
            },
          ],
          generationConfig: {
            responseModalities: ["AUDIO"],
            speechConfig,
          },
        }),
      });

      if (!upstreamRes.ok) {
        lastStatus = upstreamRes.status;
        lastDetail = (await upstreamRes.text().catch(() => "")).slice(0, 300);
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
        JSON.stringify({ error: "Neural TTS generation failed.", detail: lastDetail }),
        {
          status: lastStatus,
          headers: { ...cors, "Content-Type": "application/json" },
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

    const bodyBuffer = outputBytes.buffer.slice(
      outputBytes.byteOffset,
      outputBytes.byteOffset + outputBytes.byteLength,
    ) as ArrayBuffer;

    return new Response(bodyBuffer, {
      status: 200,
      headers: {
        ...cors,
        "Content-Type": outContentType,
        "Cache-Control": "private, max-age=3600",
        "X-TTS-Model": winningModel,
        "Access-Control-Expose-Headers": "X-TTS-Model",
      },
    });
  } catch {
    return new Response(JSON.stringify({ error: "Neural TTS gateway error." }), {
      status: 502,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }
}
