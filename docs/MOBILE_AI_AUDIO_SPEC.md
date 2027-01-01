# PureLearn Mobile Integration Spec: AI Engine, Podcast Audio & API Key Architecture

This document summarizes the exact web implementation for **API key security & resolution**, the **Gemini AI engine**, and **"The Pure Learn" Neural Podcast Audio engine**, so it can be replicated cleanly in the mobile app.

---

## 1. API Key Architecture & Security

### Core Principle
- **Never** embed `GEMINI_API_KEY` in the mobile app binary, environment bundle, or local storage.
- **Never** query `system_settings` for `gemini_api_key` directly from the mobile client.
- Always route AI and TTS requests through the hosted Vercel Edge proxy endpoints:
  - **AI Text / Streaming / Multimodal / Structured JSON**: `POST https://purelearn.vigilance.rw/api/ai`
  - **Neural TTS Audio (WAV)**: `POST https://purelearn.vigilance.rw/api/tts`
  - **YouTube & Web Link Parser**: `POST https://purelearn.vigilance.rw/api/parse-link`

### How the Web Server Fetches the API Key from the Database

Both `api/ai.ts` and `api/tts.ts` read the live Gemini API key from Supabase's `public.system_settings` table (rows where `key` is `gemini_api_key` or `system_api_key`) with a **10-minute in-memory cache**, falling back to `process.env.GEMINI_API_KEY` only if the database returns nothing:

```ts
let cachedServerDbKey: string | null = null;
let cachedServerDbKeyAt = 0;
const SERVER_KEY_TTL_MS = 10 * 60_000; // 10 minutes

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
      const res = await fetch(
        `${sbUrl.replace(/\/$/, "")}/rest/v1/system_settings?select=key,value&key=in.(gemini_api_key,system_api_key)`,
        {
          headers: {
            apikey: sbKey,
            Authorization: `Bearer ${sbKey}`,
          },
        },
      );
      if (res.ok) {
        const rows = (await res.json()) as Array<{ key?: string; value?: string }>;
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
```

> **Required Vercel Environment Variables**:
> - `SUPABASE_URL` (or `VITE_SUPABASE_URL`)
> - `SUPABASE_SERVICE_ROLE_KEY` — required so the Edge server can read `public.system_settings` even with Row-Level Security (RLS) enabled.
> - `GEMINI_API_KEY` — optional fallback key if the database row is empty.

### Supabase `public.system_settings` Keys Used

| `key` | Stored Value | Who Reads It |
|---|---|---|
| `gemini_api_key` | Active Google AI Studio key (`AIzaSy...`) | **Server proxy only** (`api/ai.ts`, `api/tts.ts`) |
| `system_api_key` | Legacy fallback key name | **Server proxy only** (`api/ai.ts`, `api/tts.ts`) |
| `ai_model` | Active Gemini model (e.g., `gemini-3.5-flash-lite`) | Client & Server (non-secret) |

### Client-Side Non-Secret Model Sync (`src/lib/gemini.ts`)
The client only fetches non-secret config (`ai_model`) from `system_settings` — **never** `gemini_api_key`:

```ts
const { data, error } = await supabase
  .from("system_settings")
  .select("key, value")
  .eq("key", "ai_model");
```

### Saving / Updating the Key in the Database (Admin Only)
Admins update the live key from the Admin Dashboard via `saveSystemApiKeyToDb()` in `src/lib/gemini.ts`:

```ts
await supabase.from("system_settings").upsert(
  {
    key: "gemini_api_key",
    value: trimmedApiKey,
    updated_at: new Date().toISOString(),
  },
  { onConflict: "key" },
);
```

---

## 2. AI Engine (`POST /api/ai`)

### Request Schema
```json
{
  "model": "gemini-3.5-flash",
  "stream": true,
  "payload": {
    "systemInstruction": {
      "parts": [{ "text": "Your system instruction..." }]
    },
    "contents": [
      {
        "role": "user",
        "parts": [{ "text": "Explain gradient descent simply." }]
      }
    ],
    "generationConfig": {
      "temperature": 0.7,
      "maxOutputTokens": 4096
    }
  }
}
```

- `"stream": true` → Returns `text/event-stream` (Gemini `:streamGenerateContent?alt=sse`).
- `"stream": false` → Returns standard `application/json` (Gemini `:generateContent`).
- The winning model is returned in the `X-AI-Model` response header.

### Model Defaults & Server-Side Failover Chain
- **Default chat/tutoring model**: `gemini-3.5-flash` (or Admin-selected model from `system_settings`).
- **Fast utility tasks** (podcast script generation, quick summaries): `gemini-3.5-flash-lite`.
- **Automatic server failover** on HTTP `503`, `429`, or `404` (250ms delay between attempts):
  1. Requested `model`
  2. `gemini-3.5-flash`
  3. `gemini-3.5-flash-lite`
  4. `gemini-2.5-flash`
  5. `gemini-2.5-flash-lite`
  6. `gemini-flash-lite-latest`

### Native YouTube Video Understanding
Include a YouTube URL directly as a `fileData` part inside `payload.contents[].parts`:
```json
{
  "fileData": {
    "fileUri": "https://www.youtube.com/watch?v=VIDEO_ID",
    "mimeType": "video/*"
  }
}
```
- Use a longer client timeout (**45 seconds**) for multimodal YouTube requests.
- Combine with `POST https://purelearn.vigilance.rw/api/parse-link` (`{ "url": "https://youtu.be/..." }`) to extract video title, channel, chapters, and description immediately on link paste.

---

## 3. Podcast Audio Engine ("The Pure Learn")

### A. Show Format & Co-Hosts
- **Show Name**: `"The Pure Learn"`
- **Co-Hosts**:
  - **Cynthia** (`speaker: "student"` / host, Female default voice: `Aoede`)
  - **Joel** (`speaker: "mentor"` / expert, Male default voice: `Puck`)
- **Supported Neural Voices**:
  - **Female**: `Aoede` (Warm & Conversational), `Kore` (Clear & Expressive), `Zephyr` (Bright & Crisp), `Leda` (Friendly & Lively)
  - **Male**: `Puck` (Energetic & Curious), `Fenrir` (Deep & Warm), `Charon` (Calm Storyteller), `Orus` (Grounded & Clear)

### B. Script Generation
1. Call `POST /api/ai` with `"stream": false`, `"model": "gemini-3.5-flash-lite"`, and a JSON `responseSchema` returning:
   ```json
   {
     "turns": [
       {
         "speaker": "student",
         "roleName": "Cynthia",
         "text": "Welcome to The Pure Learn! ..."
       },
       {
         "speaker": "mentor",
         "roleName": "Joel",
         "text": "..."
       }
     ]
   }
   ```
2. **Script guidelines**:
   - Warm intro welcoming listeners to *The Pure Learn* with Cynthia and Joel.
   - Open with a surprising, teachable real-world fun fact (varied openings — avoid always starting with `"Did you know"`).
   - Conversational, factual, teachable, with natural light humor and spoken laughter (no stage directions like `(laughs)` or `[chuckles]`).
   - Strip markdown formatting (`**`, `_`, backticks, links) and parenthetical stage directions before sending text to TTS.
3. **Script Cache Key Prefix**: `notes_audio_v9_the_pure_learn_<materialHash>`.
4. **Source Preparation (Comprehensive Coverage)**:
   - Include up to `16,000` characters of extracted material text plus document outline / section headings so the podcast covers every key concept.

### C. Neural TTS Endpoint (`POST /api/tts`)

#### TTS Model Fallback Chain
The server tries models in order within a 22s total Edge budget (20s per-model timeout):
1. `gemini-3.8-flash-tts` *(primary — uses `speech_metadata: { speaker }` per part for multi-speaker)*
2. `gemini-2.5-flash-preview-tts`
3. `gemini-2.5-pro-preview-tts`

#### Single-Speaker Request (Segment 0 — Fast Start)
```json
{
  "text": "Welcome to The Pure Learn! ...",
  "voiceName": "Aoede",
  "model": "gemini-3.8-flash-tts"
}
```

#### Multi-Speaker Request (Segments 1+)
```json
{
  "model": "gemini-3.8-flash-tts",
  "speakers": [
    { "speaker": "Cynthia", "voiceName": "Aoede" },
    { "speaker": "Joel", "voiceName": "Puck" }
  ],
  "turns": [
    { "speaker": "Cynthia", "text": "..." },
    { "speaker": "Joel", "text": "..." }
  ]
}
```

#### Response Format
- **Content-Type**: `audio/wav` (binary)
- The server converts Gemini's raw 24 kHz, 16-bit signed little-endian mono PCM into a standard 44-byte RIFF/WAVE file (`pcmToWav()`).
- Native mobile audio players (`AVPlayer` on iOS, `ExoPlayer` / `Media3` on Android, `expo-av`, `just_audio` in Flutter) can play this WAV binary directly from a local cached file.

---

## 4. Latency, Rate-Limit & UX Optimizations (Mobile Checklist)

1. **Progressive Fast-Start Segmentation**:
   - **Segment 0**: Turn `0` only (single speaker) → synthesizes in ~2.5–4s so audio starts immediately without hitting gateway timeouts.
   - **Segments 1+**: `2` turns per segment (`SEGMENT_SIZE = 2`), prefetched sequentially while the current segment plays.
2. **Strict Serial Queue (`1` TTS request at a time)**:
   - Never fire concurrent `/api/tts` calls. Queue them one-by-one to prevent `429 Too Many Requests`.
3. **In-Flight Deduplication & Persistent Disk Cache**:
   - Deduplicate identical in-flight script and TTS requests.
   - Persist synthesized WAV segments on device storage keyed by `materialId + voices + segmentIndex` (mirrors web Cache API `purelearn-tts-audio-v1`).
4. **Silent Background Pre-Generation**:
   - Wait ~1s after opening a material, then silently generate the script + Segment 0 in the background so tapping Play is instant.
5. **Real-Time Synced Subtitles & Timer**:
   - Keep the play timer paused (`00:00`) and hide subtitles until audio playback actually begins (`isSpeaking === true`).
   - Split each turn into 12–15 word subtitle cues and compute the active cue proportionally from `currentTime / duration`.
6. **Player UX**:
   - Show podcast cover art (`src/assets/podcast-cover.jpg`) with small app logo top-left, plus mini cover on the collapsed mini-player.
   - Centered play/pause/skip controls with a playback speed selector (`0.75x`, `1x`, `1.25x`, `1.5x`, `1.75x`, `2x`).
   - Use layout skeletons while script/audio is loading.
7. **Quota Exceeded (`429`) Error Handling**:
   - If `/api/tts` returns HTTP `429` or a response body matching `/exceeded|quota|resource_exhausted|billing/i`, stop playback cleanly and display `"You do not have enough credits to listen to podcasts."`.
8. **Podcast Download (All Users — Lossless WAV Stitching)**:
   - Available to all users once the podcast turns are generated.
   - Strip the 44-byte RIFF/WAVE header from each segment, concatenate all PCM byte arrays, and prepend one new 44-byte RIFF/WAVE header (24,000 Hz, 1 channel, 16-bit PCM) with the combined `dataSize`.

---

## 5. Reference Web Files
- Server AI Proxy: `api/ai.ts`
- Server Neural TTS Proxy: `api/tts.ts`
- Server Link / YouTube Parser: `api/parse-link.ts`
- Client Gemini Engine & DB Key Helper: `src/lib/gemini.ts`
- Client Podcast Audio Engine: `src/hooks/use-socratic-audio.ts`
- Client Podcast Player UI: `src/components/SocraticAudioModal.tsx`
- Podcast Cover Art: `src/assets/podcast-cover.jpg`
