import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import {
  generateGeminiStructured,
  getAiProxyEndpoint,
} from "@/lib/gemini";
import { toast } from "sonner";

export interface SocraticTurn {
  speaker: "mentor" | "student";
  roleName: string;
  text: string;
}

export interface NeuralVoiceOption {
  id: string;
  label: string;
  style: string;
  gender: "female" | "male";
}

export const NEURAL_VOICES: NeuralVoiceOption[] = [
  // Female voices
  { id: "Aoede", label: "Aoede", style: "Warm & Conversational", gender: "female" },
  { id: "Kore", label: "Kore", style: "Clear & Expressive", gender: "female" },
  { id: "Zephyr", label: "Zephyr", style: "Bright & Crisp", gender: "female" },
  { id: "Leda", label: "Leda", style: "Friendly & Lively", gender: "female" },
  // Male voices
  { id: "Puck", label: "Puck", style: "Energetic & Curious", gender: "male" },
  { id: "Fenrir", label: "Fenrir", style: "Deep & Warm", gender: "male" },
  { id: "Charon", label: "Charon", style: "Calm Storyteller", gender: "male" },
  { id: "Orus", label: "Orus", style: "Grounded & Clear", gender: "male" },
];

// Known legacy/novelty robotic synthesizers to filter out completely (browser fallback)
const ROBOTIC_VOICE_NAMES = new Set([
  "albert",
  "bad news",
  "bahh",
  "bells",
  "boing",
  "bubbles",
  "cellos",
  "deranged",
  "good news",
  "hysterical",
  "junior",
  "kathy",
  "pipe organ",
  "princess",
  "ralph",
  "trinoids",
  "vicki",
  "whisper",
  "zarvox",
  "fred",
  "bruce",
  "agnes",
  "victoria",
  "organ",
  "superstar",
  "wobble",
  "jester",
  "eddy",
  "flo",
  "grandma",
  "grandpa",
  "reed",
  "rocko",
  "sandy",
  "shelley",
]);

function isNaturalVoice(voice: SpeechSynthesisVoice): boolean {
  const name = voice.name.toLowerCase();
  for (const robotic of ROBOTIC_VOICE_NAMES) {
    if (name.includes(robotic)) return false;
  }
  if (name === "alex" || (name.includes("alex") && !name.includes("enhanced") && !name.includes("premium"))) {
    return false;
  }
  return true;
}

function scoreInquirerVoice(voice: SpeechSynthesisVoice, excludeVoiceURI?: string): number {
  if (excludeVoiceURI && voice.voiceURI === excludeVoiceURI) return -500;
  if (!voice.lang.startsWith("en")) return -500;
  if (!isNaturalVoice(voice)) return -500;

  const n = voice.name.toLowerCase();
  let score = 100;
  if (!voice.localService) score += 60;
  if (n.includes("google us english") || n.includes("google uk english female") || n.includes("google uk english male")) {
    score += 150;
  }
  if (n.includes("natural")) score += 140;
  if (n.includes("premium")) score += 130;
  if (n.includes("enhanced")) score += 120;
  if (n.includes("neural")) score += 120;
  if (n.includes("siri")) score += 90;
  if (n.includes("ava") || n.includes("serena") || n.includes("zoe") || n.includes("jenny") || n.includes("aria") || n.includes("evan") || n.includes("nathan")) {
    score += 80;
  }
  if (n.includes("oliver") || n.includes("jamie") || n.includes("daniel") || n.includes("karen") || n.includes("moira")) {
    score += 60;
  }
  return score;
}

function scoreMentorVoice(voice: SpeechSynthesisVoice, excludeVoiceURI?: string): number {
  if (excludeVoiceURI && voice.voiceURI === excludeVoiceURI) return -500;
  if (!voice.lang.startsWith("en")) return -500;
  if (!isNaturalVoice(voice)) return -500;

  const n = voice.name.toLowerCase();
  let score = 100;
  if (n.includes("natural")) score += 140;
  if (n.includes("premium")) score += 130;
  if (n.includes("enhanced")) score += 120;
  if (n.includes("neural")) score += 120;
  if (n.includes("siri")) score += 90;
  if (n.includes("daniel") || n.includes("oliver") || n.includes("jamie") || n.includes("samantha") || n.includes("serena")) {
    score += 80;
  }
  if (n.includes("google uk english male") || n.includes("google us english")) {
    score += 100;
  }
  return score;
}

function cleanSpokenText(text: string): string {
  return text
    .replace(/[*_]{1,3}([^*_]+)[*_]{1,3}/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\([a-zA-Z\s]{2,30}\)/g, "")
    .replace(/\[[a-zA-Z\s]{2,30}\]/g, "")
    .replace(/[—–]/g, ", ")
    .replace(/\be\.g\.\b/gi, "for example")
    .replace(/\bi\.e\.\b/gi, "that is")
    .replace(/\betc\.\b/gi, "etcetera")
    .replace(/\.{2,}/g, "... ")
    .replace(/\s+/g, " ")
    .trim();
}

function getTtsEndpoint(): string {
  const aiEndpoint = getAiProxyEndpoint();
  if (aiEndpoint.endsWith("/api/ai")) {
    return `${aiEndpoint.slice(0, -7)}/api/tts`;
  }
  return "/api/tts";
}

function getTtsHeaders(): Record<string, string> {
  // API keys are resolved strictly server-side in /api/tts — never sent from the browser
  return { "Content-Type": "application/json" };
}

function buildTurnProgressOffsets(turns: SocraticTurn[]): number[] {
  const lengths = turns.map((t) => Math.max(20, cleanSpokenText(t.text).length));
  const total = lengths.reduce((sum, n) => sum + n, 0) || 1;
  let acc = 0;
  return lengths.map((len) => {
    const startRatio = acc / total;
    acc += len;
    return startRatio;
  });
}

/**
 * Splits a spoken turn into short, readable real-time subtitle lines (1–2 lines max)
 * so captions track what the host is actively saying instead of showing walls of text.
 */
function splitTurnIntoSubtitleCues(text: string): string[] {
  const cleaned = cleanSpokenText(text);
  if (!cleaned) return [];
  const rawSentences = cleaned
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const cues: string[] = [];
  for (const sentence of rawSentences) {
    const words = sentence.split(/\s+/);
    if (words.length <= 15) {
      cues.push(sentence);
      continue;
    }
    // Break longer sentences naturally on commas/dashes or ~12-word chunks
    const clauses = sentence
      .split(/(?<=[,;—–-])\s+/)
      .map((c) => c.trim())
      .filter(Boolean);
    let buffer = "";
    for (const clause of clauses) {
      const candidate = buffer ? `${buffer} ${clause}` : clause;
      if (candidate.split(/\s+/).length <= 15) {
        buffer = candidate;
      } else {
        if (buffer) cues.push(buffer);
        const cWords = clause.split(/\s+/);
        if (cWords.length <= 15) {
          buffer = clause;
        } else {
          for (let i = 0; i < cWords.length; i += 12) {
            cues.push(cWords.slice(i, i + 12).join(" "));
          }
          buffer = "";
        }
      }
    }
    if (buffer) cues.push(buffer);
  }
  return cues.length > 0 ? cues : [cleaned];
}

function pickSubtitleForTurnProgress(text: string, turnProgress01: number): string {
  const cues = splitTurnIntoSubtitleCues(text);
  if (cues.length === 0) return "";
  if (cues.length === 1) return cues[0];

  const weights = cues.map((c) => Math.max(8, c.length));
  const total = weights.reduce((a, b) => a + b, 0) || 1;
  const clamped = Math.max(0, Math.min(0.9999, turnProgress01));
  let acc = 0;
  for (let i = 0; i < cues.length; i++) {
    acc += weights[i] / total;
    if (clamped < acc) return cues[i];
  }
  return cues[cues.length - 1];
}

// Progressive Fast-Start Segmentation:
// - Segment 0 = Turn 0 ONLY (1 punchy fun-fact opener, single speaker → synthesizes in ~2.5–4s!)
// - Segments 1+ = 2 turns each (1 Host + 1 Expert exchange → prefetches seamlessly while playing)
const SEGMENT_SIZE = 2;

// Module-level shared caches + strict 1-request-at-a-time TTS serial queue
const SHARED_AUDIO_BLOB_CACHE = new Map<string, string>();
const SHARED_IN_FLIGHT_TTS = new Map<string, Promise<string | null>>();
const SHARED_IN_FLIGHT_SCRIPT = new Map<string, Promise<SocraticTurn[]>>();
const PREGEN_COMPLETED_KEYS = new Set<string>();
const PREGEN_IN_FLIGHT_KEYS = new Set<string>();
const BROWSER_TTS_CACHE_NAME = "purelearn-tts-audio-v1";
let pregenActive = false;
let pregenPendingTask: (() => Promise<void>) | null = null;
let ttsSerialTail: Promise<void> = Promise.resolve();
const TTS_COOLDOWN_STORAGE_KEY = "purelearn_tts_429_until";
const PODCAST_INSUFFICIENT_CREDITS_MSG = "You do not have enough credits to listen to podcasts.";
let lastTtsErrorKind: "quota" | "generic" | null = null;

function isTtsQuotaExceededResponse(status: number, bodyText: string): boolean {
  if (status === 429) return true;
  return /exceeded|quota|resource_exhausted|billing/i.test(bodyText);
}

async function readPersistentAudioCache(cacheKey: string): Promise<string | null> {
  if (typeof window === "undefined" || !("caches" in window)) return null;
  try {
    const cache = await window.caches.open(BROWSER_TTS_CACHE_NAME);
    const reqUrl = `https://purelearn.local/tts-cache/${encodeURIComponent(cacheKey)}`;
    const match = await cache.match(reqUrl);
    if (!match) return null;
    const blob = await match.blob();
    if (!blob || blob.size < 100) return null;
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

function writePersistentAudioCache(cacheKey: string, blob: Blob, contentType: string) {
  if (typeof window === "undefined" || !("caches" in window)) return;
  void (async () => {
    try {
      const cache = await window.caches.open(BROWSER_TTS_CACHE_NAME);
      const reqUrl = `https://purelearn.local/tts-cache/${encodeURIComponent(cacheKey)}`;
      await cache.put(
        reqUrl,
        new Response(blob, { headers: { "Content-Type": contentType || "audio/wav" } }),
      );
    } catch {
      // ignore quota / private mode errors
    }
  })();
}

/**
 * Extracts raw PCM payload + format metadata from a RIFF/WAVE buffer and stitches
 * multiple WAV segments losslessly into a single downloadable .wav Blob.
 */
function parseWavChunk(buffer: ArrayBuffer): {
  pcm: Uint8Array;
  sampleRate: number;
  channels: number;
  bitsPerSample: number;
} | null {
  if (buffer.byteLength < 44) return null;
  const view = new DataView(buffer);
  const readStr = (offset: number, len: number) => {
    let s = "";
    for (let i = 0; i < len; i++) s += String.fromCharCode(view.getUint8(offset + i));
    return s;
  };
  if (readStr(0, 4) !== "RIFF" || readStr(8, 4) !== "WAVE") return null;

  let sampleRate = 24000;
  let channels = 1;
  let bitsPerSample = 16;
  let offset = 12;

  while (offset + 8 <= buffer.byteLength) {
    const chunkId = readStr(offset, 4);
    const chunkSize = view.getUint32(offset + 4, true);
    const dataStart = offset + 8;
    if (chunkId === "fmt " && dataStart + 16 <= buffer.byteLength) {
      channels = view.getUint16(dataStart + 2, true) || 1;
      sampleRate = view.getUint32(dataStart + 4, true) || 24000;
      bitsPerSample = view.getUint16(dataStart + 14, true) || 16;
    } else if (chunkId === "data") {
      const safeSize = Math.min(chunkSize, buffer.byteLength - dataStart);
      if (safeSize > 0) {
        return {
          pcm: new Uint8Array(buffer, dataStart, safeSize),
          sampleRate,
          channels,
          bitsPerSample,
        };
      }
    }
    offset = dataStart + chunkSize + (chunkSize % 2);
  }
  return null;
}

function stitchWavBuffers(buffers: ArrayBuffer[]): Blob | null {
  const parsed = buffers
    .map(parseWavChunk)
    .filter((c): c is NonNullable<ReturnType<typeof parseWavChunk>> => Boolean(c));
  if (parsed.length === 0) return null;

  const { sampleRate, channels, bitsPerSample } = parsed[0];
  const totalDataBytes = parsed.reduce((sum, c) => sum + c.pcm.byteLength, 0);
  const out = new ArrayBuffer(44 + totalDataBytes);
  const view = new DataView(out);
  const writeAscii = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };

  const byteRate = (sampleRate * channels * bitsPerSample) / 8;
  const blockAlign = (channels * bitsPerSample) / 8;

  writeAscii(0, "RIFF");
  view.setUint32(4, 36 + totalDataBytes, true);
  writeAscii(8, "WAVE");
  writeAscii(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeAscii(36, "data");
  view.setUint32(40, totalDataBytes, true);

  const outBytes = new Uint8Array(out);
  let cursor = 44;
  for (const chunk of parsed) {
    outBytes.set(chunk.pcm, cursor);
    cursor += chunk.pcm.byteLength;
  }

  return new Blob([out], { type: "audio/wav" });
}

function enqueueSingleTtsRequest<T>(fn: () => Promise<T>): Promise<T> {
  const run = ttsSerialTail.then(fn, fn);
  // Small 200ms breather between sequential TTS calls so RPM never spikes
  ttsSerialTail = run.then(
    () => new Promise<void>((r) => setTimeout(r, 200)),
    () => new Promise<void>((r) => setTimeout(r, 200)),
  );
  return run;
}

function getTtsCooldownUntil(): number {
  try {
    if (typeof sessionStorage !== "undefined") {
      return Number(sessionStorage.getItem(TTS_COOLDOWN_STORAGE_KEY) || "0") || 0;
    }
  } catch {
    // ignore
  }
  return 0;
}

function setTtsCooldown(ms: number) {
  try {
    if (typeof sessionStorage !== "undefined") {
      sessionStorage.setItem(TTS_COOLDOWN_STORAGE_KEY, String(Date.now() + ms));
    }
  } catch {
    // ignore
  }
}

function buildPodcastCacheKey(title: string, content: string, id?: string | null): string {
  const resolvedTitle = title || "Active Study Material";
  const contentSig = (content || "").slice(0, 60).replace(/[^a-zA-Z0-9]/g, "");
  return `notes_audio_v9_the_pure_learn_${id || encodeURIComponent(resolvedTitle.slice(0, 30))}_${contentSig}`;
}

function getSegmentIndexForTurn(turnIndex: number): number {
  if (turnIndex <= 0) return 0;
  return 1 + Math.floor((turnIndex - 1) / SEGMENT_SIZE);
}

function getTotalSegmentsShared(turnCount: number): number {
  if (turnCount <= 0) return 0;
  if (turnCount === 1) return 1;
  return 1 + Math.ceil((turnCount - 1) / SEGMENT_SIZE);
}

function getSegmentSliceShared(allTurns: SocraticTurn[], segmentIndex: number) {
  if (segmentIndex <= 0) {
    const endTurn = Math.min(allTurns.length, 1);
    return { startTurn: 0, endTurn, slice: allTurns.slice(0, endTurn) };
  }
  const startTurn = 1 + (segmentIndex - 1) * SEGMENT_SIZE;
  const endTurn = Math.min(allTurns.length, startTurn + SEGMENT_SIZE);
  return { startTurn, endTurn, slice: allTurns.slice(startTurn, endTurn) };
}

function getDefaultTtsModel(): string {
  return (import.meta.env.VITE_GEMINI_TTS_MODEL as string | undefined)?.trim() || "gemini-3.8-flash-tts";
}

function prepareComprehensivePodcastSource(rawContent: string): {
  outline: string;
  body: string;
} {
  // 1. Strip giant base64 image payloads so zero context budget is wasted on raw data URIs
  const cleaned = (rawContent || "")
    .replace(
      /!\[([^\]]*)\]\s*\(\s*data:image\/[a-zA-Z0-9.+-]+;base64,[A-Za-z0-9+/=\s]+\)/gi,
      (_m, alt: string) => `[Figure: ${(alt || "Diagram").trim()}]`,
    )
    .replace(
      /!\[([^\]]*)\]\s*\(\s*attachment:[^)]+\)/gi,
      (_m, alt: string) => `[Figure: ${(alt || "Diagram").trim()}]`,
    )
    .replace(/data:image\/[a-zA-Z0-9.+-]+;base64,[A-Za-z0-9+/=\s]{60,}/gi, "[Figure]")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  // 2. Extract all markdown headings so Cynthia & Joel cover EVERY section of the material
  const headings: string[] = [];
  for (const line of cleaned.split("\n")) {
    const match = line.match(/^\s{0,3}#{1,4}\s+(.+)$/);
    if (match?.[1]) {
      const h = match[1].replace(/[*_`]/g, "").trim();
      if (h && !headings.includes(h)) headings.push(h);
    }
  }
  const outline = headings.slice(0, 30).join(" | ");

  // 3. Preserve up to 16,000 clean chars; if longer, sample evenly across beginning, middle, and end
  const MAX_CHARS = 16_000;
  if (cleaned.length <= MAX_CHARS) {
    return { outline, body: cleaned };
  }

  const chunkCount = 4;
  const chunkSize = Math.floor(MAX_CHARS / chunkCount);
  const step = Math.floor((cleaned.length - chunkSize) / (chunkCount - 1));
  const parts: string[] = [];
  for (let i = 0; i < chunkCount; i++) {
    const start = i === chunkCount - 1 ? cleaned.length - chunkSize : i * step;
    parts.push(cleaned.slice(start, start + chunkSize).trim());
  }
  return { outline, body: parts.join("\n\n[... continued ...]\n\n") };
}

async function generatePodcastTurnsScript(
  resolvedTitle: string,
  content: string,
): Promise<SocraticTurn[]> {
  const schema = {
    type: "OBJECT",
    properties: {
      title: { type: "STRING" },
      turns: {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: {
            speaker: { type: "STRING", enum: ["mentor", "student"] },
            roleName: { type: "STRING" },
            text: { type: "STRING" },
          },
          required: ["speaker", "roleName", "text"],
        },
      },
    },
    required: ["title", "turns"],
  };

  const { outline, body: cleanContent } = prepareComprehensivePodcastSource(content);
  const prompt = `You are writing a full-length, laugh-out-loud, deeply teachable, studio-quality episode of the podcast **"The Pure Learn"** (~5 to 8 minutes spoken), co-hosted by two charismatic, witty best-friend co-hosts named **Cynthia** (female) and **Joel** (male) who make complex topics feel effortless, warm, and genuinely hilarious to listen to.

CRITICAL RULES:
1. WARM, ENERGETIC INTRO TO "THE PURE LEARN" + SURPRISING FUN FACT (VARY THE OPENING HOOK):
   - **Turn 1 (Cynthia, speaker: "mentor", roleName: "Cynthia")**: Open with a brief, warm, charismatic studio welcome to **"The Pure Learn"** introducing herself and Joel ("Hey everyone, welcome to The Pure Learn! I'm Cynthia, here with Joel..."), immediately paired with a concrete, surprising real-world fun fact tied directly to "${resolvedTitle}". Keep Turn 1 crisp and punchy (**2 to 3 sentences, ~40 to 60 words**) so the show launches with instant energy!
   - IMPORTANT: Do NOT always say "Did you know...". Vary the fun-fact hook naturally across episodes ("Picture this...", "Here's something wild...", "Quick reality check...", "Wait until you hear this...", "Most people never stop to think about this, but...").
   - **Turn 2 (Joel, speaker: "student", roleName: "Joel")**: Jump right in with a playful greeting, a quick laugh or witty quip reacting to Cynthia's fun fact ("Haha, love it, Cynthia—..."), and set up why this topic is way cooler than textbooks make it sound.

2. FULL-LENGTH, COMPLETE COVERAGE OF ALL NECESSARY INFORMATION:
   - Generate **14 to 18 substantial conversational turns** alternating naturally between **Cynthia** and **Joel** so the episode feels like a real, complete podcast — NOT a rushed summary!
   - **MUST COVER EVERY MAJOR TOPIC IN THE MATERIAL**: Walk through all key sections, definitions, mechanisms, code logic, examples, formulas, results, and takeaways across the ENTIRE material (beginning, middle, AND end) — do NOT skip sections or stay only on the introduction!
   - **Turns 2 to 18**: Each turn should be **3 to 5 natural, flowing spoken sentences** (~60 to 100 words per turn), giving concepts room to breathe with stories, analogies, humor, and crystal-clear explanations.

3. GENUINE HUMAN HUMOR, CHEMISTRY & NATURAL LAUGHTER:
   - Make **Cynthia** and **Joel** sound like two smart, hilarious friends who genuinely crack each other up (think Radiolab meets Ologies meets Veritasium):
     * **Cynthia (speaker: "mentor", roleName: "Cynthia")**: Warm, curious, quick-witted storyteller. Drops surprising facts, relatable funny analogies (coffee shop queues, chaotic group projects, overconfident GPS, midnight cramming), playful teasing ("Wait, Joel—haha, are you serious right now?", "Honestly, whoever named this woke up and chose chaos"), and keeps the conversation electric.
     * **Joel (speaker: "student", roleName: "Joel")**: Sharp, dry-humored, warm explainer. Riffs right back on Cynthia's jokes, laughs naturally when she lands a good one ("Hahaha, okay fair point, Cynthia!", "Heh, I'm never unseeing that image"), and turns the actual science, formulas, code, and mechanisms into crystal-clear mental models without ever sounding stiff or lecture-y.
   - **Natural spoken laughter**: Weave genuine, natural spoken chuckles and laughs directly into their dialogue whenever they react to a joke or absurd analogy (e.g., "Haha, wait—", "Heh, okay that's actually brilliant", "Hahaha, I knew you were going to say that!"). Call each other by name (**Cynthia** and **Joel**) naturally throughout the show.
   - Use contractions ("don't", "it's", "that's", "here's"), natural pauses, and playful callbacks to earlier jokes in the episode!

4. FIVE-ACT EPISODE ARC (COVER EVERYTHING IN THE MATERIAL):
   - **Act 1 — Warm Intro & The Fact Hook (Turns 1–2)**: Cynthia welcomes listeners to The Pure Learn with Joel, drops the mind-blowing fun fact, and Joel riffs on it with humor.
   - **Act 2 — The Big Idea & Funny Analogy (Turns 3–6)**: Explain the foundational principles using an unforgettable, humorous everyday analogy they both laugh about.
   - **Act 3 — Under the Hood (Turns 7–12)**: Walk through ALL core mechanisms, technical details, code/examples, formulas, or step-by-step logic from EVERY section of the material in plain, vivid spoken English.
   - **Act 4 — Myth-Busting & Classic Traps (Turns 13–15)**: Lightheartedly roast the classic mistakes and misconceptions students always fall for, and show how to dodge them effortlessly.
   - **Act 5 — Mic-Drop Takeaways & Warm Sign-Off (Final 2–3 Turns)**: Tie everything back to the opening fact with punchy, memorable exam & real-world takeaways and a warm, friendly sign-off from Cynthia and Joel.

5. WRITTEN STRICTLY FOR THE EAR:
   - ABSOLUTELY NO MARKDOWN formatting, asterisks, hashes, bullet points, or bracketed/parenthesized stage directions like [laughs] or (chuckles) — write laughter naturally as spoken words ("Haha", "Heh") so the voice model laughs expressively instead of reading brackets aloud.
   - Translate symbols and formulas into natural spoken words (e.g., "squared", "divided by", "approaches zero").

Material Title: "${resolvedTitle}"
${outline ? `Complete Material Sections Outline (cover all of these): ${outline}\n` : ""}Study Material Content:
${cleanContent || "Foundational academic overview of " + resolvedTitle}`;

  const res = await generateGeminiStructured<{
    title: string;
    turns: SocraticTurn[];
  }>({
    preferredModel: "gemini-3.5-flash-lite",
    systemInstruction:
      "You produce full-length (14-18 turns), witty, warm, deeply human and fact-first educational episodes of 'The Pure Learn' podcast hosted by Cynthia (female, speaker: 'mentor', roleName: 'Cynthia') and Joel (male, speaker: 'student', roleName: 'Joel'), with a warm intro to The Pure Learn, natural humor, spoken laughter ('Haha', 'Heh'), and varied real-world fun-fact hooks.",
    prompt,
    responseSchema: schema,
    maxOutputTokens: 5120,
    temperature: 0.88,
  });

  if (res.data.turns && res.data.turns.length > 0) {
    return res.data.turns.map((t) => ({
      ...t,
      roleName: t.speaker === "mentor" ? "Cynthia" : "Joel",
    }));
  }
  throw new Error("No conversation turns returned");
}

function getOrGeneratePodcastTurnsScript(
  cacheKey: string,
  resolvedTitle: string,
  content: string,
): Promise<SocraticTurn[]> {
  const existing = SHARED_IN_FLIGHT_SCRIPT.get(cacheKey);
  if (existing) return existing;
  const promise = generatePodcastTurnsScript(resolvedTitle, content).finally(() => {
    SHARED_IN_FLIGHT_SCRIPT.delete(cacheKey);
  });
  SHARED_IN_FLIGHT_SCRIPT.set(cacheKey, promise);
  return promise;
}

async function synthesizeSegmentAudioShared(
  allTurns: SocraticTurn[],
  segmentIndex: number,
  options?: {
    model?: string;
    hostVoice?: string;
    expertVoice?: string;
    onModelUsed?: (m: string) => void;
    bypassCooldown?: boolean;
  },
): Promise<string | null> {
  const { slice } = getSegmentSliceShared(allTurns, segmentIndex);
  if (slice.length === 0) return null;

  const structuredTurns = slice
    .map((t) => ({
      speaker: t.speaker === "mentor" ? "Cynthia" : "Joel",
      text: cleanSpokenText(t.text),
    }))
    .filter((t) => Boolean(t.text));
  const transcript = structuredTurns.map((t) => `${t.speaker}: ${t.text}`).join("\n").trim();
  if (!transcript) return null;

  const requestedModel = options?.model || getDefaultTtsModel();
  const hostVoice = options?.hostVoice || "Aoede";
  const expertVoice = options?.expertVoice || "Puck";
  const cacheKey = `seg${segmentIndex}::${requestedModel}::${hostVoice}::${expertVoice}::${transcript.slice(0, 100)}::${transcript.length}`;

  const cached = SHARED_AUDIO_BLOB_CACHE.get(cacheKey);
  if (cached) return cached;

  const inFlight = SHARED_IN_FLIGHT_TTS.get(cacheKey);
  if (inFlight) return inFlight;

  const promise = (async () => {
    // Instant hit (<20ms) from persistent browser Cache API across reloads / revisits
    const persistedUrl = await readPersistentAudioCache(cacheKey);
    if (persistedUrl) {
      SHARED_AUDIO_BLOB_CACHE.set(cacheKey, persistedUrl);
      return persistedUrl;
    }

    return enqueueSingleTtsRequest(async () => {
      if (!options?.bypassCooldown && Date.now() < getTtsCooldownUntil()) {
        return null;
      }

      const isSingleTurn = structuredTurns.length === 1;
      const singleSpeakerVoice =
        structuredTurns[0]?.speaker === "Joel" ? expertVoice : hostVoice;
      const requestBody = isSingleTurn
        ? {
            text: structuredTurns[0].text,
            voiceName: singleSpeakerVoice,
            model: requestedModel,
          }
        : {
            text: transcript,
            turns: structuredTurns,
            model: requestedModel,
            speakers: [
              { speaker: "Cynthia", voiceName: hostVoice },
              { speaker: "Joel", voiceName: expertVoice },
            ],
          };

      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 26000);
          const res = await fetch(getTtsEndpoint(), {
            method: "POST",
            headers: getTtsHeaders(),
            body: JSON.stringify(requestBody),
            signal: controller.signal,
          });
          clearTimeout(timer);

          if (!res.ok) {
            const errBody = await res.text().catch(() => "");
            if (isTtsQuotaExceededResponse(res.status, errBody)) {
              // Pause further background TTS calls across the session on 429/quota exceeded
              lastTtsErrorKind = "quota";
              setTtsCooldown(5 * 60_000);
              return null;
            }
            lastTtsErrorKind = "generic";
            if (attempt === 0 && res.status >= 500) {
              await new Promise((r) => setTimeout(r, 700));
              continue;
            }
            return null;
          }

          const contentType = res.headers.get("content-type") || "";
          if (!contentType.startsWith("audio/")) {
            lastTtsErrorKind = "generic";
            return null;
          }

          const usedModel = res.headers.get("x-tts-model");
          if (usedModel) options?.onModelUsed?.(usedModel);

          const blob = await res.blob();
          if (!blob || blob.size < 100) {
            lastTtsErrorKind = "generic";
            return null;
          }

          const objectUrl = URL.createObjectURL(blob);
          SHARED_AUDIO_BLOB_CACHE.set(cacheKey, objectUrl);
          writePersistentAudioCache(cacheKey, blob, contentType);
          // Clear any prior 429 cooldown / error state once a request succeeds
          lastTtsErrorKind = null;
          setTtsCooldown(0);
          return objectUrl;
        } catch {
          if (attempt === 0) {
            await new Promise((r) => setTimeout(r, 700));
            continue;
          }
          return null;
        }
      }
      return null;
    });
  })().finally(() => {
    SHARED_IN_FLIGHT_TTS.delete(cacheKey);
  });

  SHARED_IN_FLIGHT_TTS.set(cacheKey, promise);
  return promise;
}

/**
 * Silently pre-generates the podcast script + first studio audio segment (Turns 1–5)
 * in the background so that when the user clicks "Listen to Notes" or asks for a podcast,
 * playback starts instantaneously with zero waiting.
 */
export function pregeneratePodcastInBackground(material: {
  title?: string | null;
  content?: string | null;
  id?: string | null;
}) {
  if (typeof window === "undefined") return;
  if (Date.now() < getTtsCooldownUntil()) return;
  const content = (material.content || "").trim();
  const title = (material.title || "").trim();
  // Skip empty/placeholder workspaces
  if (!title || content.length < 40 || content === "General chat workspace") return;

  const cacheKey = buildPodcastCacheKey(title, content, material.id);
  if (PREGEN_COMPLETED_KEYS.has(cacheKey) || PREGEN_IN_FLIGHT_KEYS.has(cacheKey)) {
    return;
  }

  const runTask = async () => {
    if (PREGEN_COMPLETED_KEYS.has(cacheKey) || PREGEN_IN_FLIGHT_KEYS.has(cacheKey)) return;
    PREGEN_IN_FLIGHT_KEYS.add(cacheKey);
    try {
      let turns: SocraticTurn[] | null = null;
      try {
        const cachedRaw = localStorage.getItem(cacheKey);
        if (cachedRaw) {
          const parsed = JSON.parse(cachedRaw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            turns = parsed;
          }
        }
      } catch {
        // ignore bad cache
      }

      if (!turns) {
        turns = await getOrGeneratePodcastTurnsScript(cacheKey, title, content);
        try {
          localStorage.setItem(cacheKey, JSON.stringify(turns));
        } catch {
          // ignore storage quota
        }
      }

      // Pre-synthesize Segment 0 (punchy opening hook — ~2.5–4s) silently so clicking Play is instant
      if (turns && turns.length > 0) {
        const url = await synthesizeSegmentAudioShared(turns, 0);
        if (url) {
          PREGEN_COMPLETED_KEYS.add(cacheKey);
        }
      }
    } catch {
      // Completely silent — never disturb the user
    } finally {
      PREGEN_IN_FLIGHT_KEYS.delete(cacheKey);
    }
  };

  if (pregenActive) {
    // Keep only the latest material/chat queued so rapid switching never piles up requests
    pregenPendingTask = runTask;
    return;
  }

  const drain = async (task: () => Promise<void>) => {
    pregenActive = true;
    try {
      await task();
    } finally {
      pregenActive = false;
      if (pregenPendingTask) {
        const next = pregenPendingTask;
        pregenPendingTask = null;
        void drain(next);
      }
    }
  };

  void drain(runTask);
}

/**
 * Custom Hook that manages an active Fact-First Podcast Audio session across both
 * the full-screen modal and the persistent mini popup docked on top of text input.
 * Uses studio-quality Gemini Neural TTS (/api/tts) with background pre-generation.
 */
export function useSocraticAudio() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isPopupVisible, setIsPopupVisible] = useState(false);

  const [materialTitle, setMaterialTitle] = useState("");
  const [materialContent, setMaterialContent] = useState("");
  const [materialId, setMaterialId] = useState<string | null>(null);
  const [canDownloadPodcast, setCanDownloadPodcast] = useState(false);
  const [isDownloadingPodcast, setIsDownloadingPodcast] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState<{ completed: number; total: number } | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [isSynthesizingAudio, setIsSynthesizingAudio] = useState(false);
  const [hasStartedSpeaking, setHasStartedSpeaking] = useState(false);
  const [podcastError, setPodcastError] = useState<string | null>(null);
  const [audioEngine, setAudioEngine] = useState<"neural" | "browser">("neural");
  const [turns, setTurns] = useState<SocraticTurn[]>([]);
  const [currentTurnIndex, setCurrentTurnIndex] = useState(0);
  const [activeSubtitle, setActiveSubtitle] = useState("");
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const [durationSec, setDurationSec] = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1.0);
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [isMuted, setIsMuted] = useState(false);
  const [showVoiceSettings, setShowVoiceSettings] = useState(false);

  // Studio Neural Voice defaults: Female Host (Aoede) & Male Expert (Puck)
  const [mentorNeuralVoice, setMentorNeuralVoice] = useState<string>("Aoede");
  const [studentNeuralVoice, setStudentNeuralVoice] = useState<string>("Puck");
  const [ttsModel, setTtsModel] = useState<string>(
    (import.meta.env.VITE_GEMINI_TTS_MODEL as string | undefined)?.trim() || "gemini-3.8-flash-tts",
  );
  const [activeTtsModel, setActiveTtsModel] = useState<string>("");

  // Fallback browser voices
  const [mentorVoiceURI, setMentorVoiceURI] = useState<string>("");
  const [studentVoiceURI, setStudentVoiceURI] = useState<string>("");

  const isPlayingRef = useRef(false);
  const currentTurnRef = useRef(0);
  const turnsRef = useRef<SocraticTurn[]>([]);
  const speedRef = useRef(1.0);
  const mutedRef = useRef(false);
  const mentorNeuralRef = useRef(mentorNeuralVoice);
  const studentNeuralRef = useRef(studentNeuralVoice);
  const ttsModelRef = useRef(ttsModel);

  // Audio playback & segmented multi-speaker neural cache refs
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const audioBlobCacheRef = useRef<Map<string, string>>(new Map());
  const inFlightTtsRef = useRef<Map<string, Promise<string | null>>>(new Map());
  const playbackSessionIdRef = useRef<number>(0);
  const segmentUrlsRef = useRef<Map<number, string>>(new Map());
  const segmentDurationsRef = useRef<Map<number, number>>(new Map());
  const activeSegmentIdxRef = useRef<number>(0);
  const segmentTimeOffsetRef = useRef<number>(0);

  isPlayingRef.current = isPlaying;
  currentTurnRef.current = currentTurnIndex;
  turnsRef.current = turns;
  speedRef.current = playbackSpeed;
  mutedRef.current = isMuted;
  mentorNeuralRef.current = mentorNeuralVoice;
  studentNeuralRef.current = studentNeuralVoice;
  ttsModelRef.current = ttsModel;

  // Apply playbackSpeed live to active neural Audio element
  useEffect(() => {
    if (audioElRef.current) {
      audioElRef.current.playbackRate = playbackSpeed;
    }
  }, [playbackSpeed]);

  // Apply mute live to active neural Audio element
  useEffect(() => {
    if (audioElRef.current) {
      audioElRef.current.muted = isMuted;
    }
  }, [isMuted]);

  // Keep live elapsed time strictly gated on speaking having actually started
  useEffect(() => {
    if (!isPlaying || !hasStartedSpeaking) return;
    const timer = setInterval(() => {
      const el = audioElRef.current;
      if (el && Number.isFinite(el.duration) && el.duration > 0) {
        setCurrentTimeSec(segmentTimeOffsetRef.current + el.currentTime);
      }
    }, 200);
    return () => clearInterval(timer);
  }, [isPlaying, hasStartedSpeaking]);

  const stopAllAudio = useCallback(() => {
    playbackSessionIdRef.current += 1;
    if (audioElRef.current) {
      try {
        audioElRef.current.pause();
        audioElRef.current.onended = null;
        audioElRef.current.onerror = null;
        audioElRef.current.src = "";
      } catch {
        // ignore
      }
      audioElRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsSynthesizingAudio(false);
  }, []);

  // Cleanup active playback on unmount (preserve shared pre-generated audio blob cache across views)
  useEffect(() => {
    return () => {
      stopAllAudio();
    };
  }, [stopAllAudio]);

  // Filter & rank available browser fallback voices
  const filteredVoices = useMemo(() => {
    return availableVoices
      .filter((v) => v.lang.startsWith("en") && isNaturalVoice(v))
      .sort((a, b) => scoreInquirerVoice(b) - scoreInquirerVoice(a));
  }, [availableVoices]);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;

    const updateVoices = () => {
      const v = window.speechSynthesis.getVoices();
      if (v.length > 0) {
        setAvailableVoices(v);
        const validVoices = v.filter((item) => item.lang.startsWith("en") && isNaturalVoice(item));
        if (validVoices.length > 0) {
          const savedMentor = localStorage.getItem("socratic_mentor_voice");
          const savedStudent = localStorage.getItem("socratic_student_voice");
          const bestMentor =
            validVoices.find((item) => item.voiceURI === savedMentor) ||
            validVoices.slice().sort((a, b) => scoreMentorVoice(b) - scoreMentorVoice(a))[0] ||
            validVoices[0];
          const bestStudent =
            validVoices.find((item) => item.voiceURI === savedStudent) ||
            validVoices
              .slice()
              .sort((a, b) => scoreInquirerVoice(b, bestMentor?.voiceURI) - scoreInquirerVoice(a, bestMentor?.voiceURI))[0] ||
            validVoices.find((item) => item.voiceURI !== bestMentor?.voiceURI) ||
            validVoices[0];
          if (bestMentor) setMentorVoiceURI(bestMentor.voiceURI);
          if (bestStudent) setStudentVoiceURI(bestStudent.voiceURI);
        }
      }
    };

    updateVoices();
    window.speechSynthesis.onvoiceschanged = updateVoices;
  }, []);

  const getSegmentSlice = getSegmentSliceShared;

  /**
   * Synthesizes a 5-turn multi-speaker segment (Female Host + Male Expert) via `gemini-3.8-flash-tts`,
   * reusing the shared module-level pre-generation cache for instant startup.
   */
  const fetchSegmentNeuralAudioUrl = useCallback(
    async (allTurns: SocraticTurn[], segmentIndex: number, bypassCooldown = false): Promise<string | null> => {
      const url = await synthesizeSegmentAudioShared(allTurns, segmentIndex, {
        model: ttsModelRef.current,
        hostVoice: mentorNeuralRef.current,
        expertVoice: studentNeuralRef.current,
        onModelUsed: (m) => setActiveTtsModel(m),
        bypassCooldown,
      });
      if (url) {
        segmentUrlsRef.current.set(segmentIndex, url);
      }
      return url;
    },
    [],
  );

  /**
   * Fetches single-turn studio neural audio from `/api/tts` (used for previews).
   */
  const fetchNeuralAudioUrl = useCallback(
    async (text: string, voiceName: string, _speaker: "mentor" | "student"): Promise<string | null> => {
      const cleaned = cleanSpokenText(text);
      if (!cleaned) return null;

      const requestedModel = ttsModelRef.current;
      const cacheKey = `${requestedModel}::${voiceName}::${cleaned}`;
      const cached = audioBlobCacheRef.current.get(cacheKey);
      if (cached) return cached;

      const existing = inFlightTtsRef.current.get(cacheKey);
      if (existing) return existing;

      const promise = (async () => {
        try {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 25000);
          const res = await fetch(getTtsEndpoint(), {
            method: "POST",
            headers: getTtsHeaders(),
            body: JSON.stringify({
              text: cleaned,
              voiceName,
              model: requestedModel,
            }),
            signal: controller.signal,
          });
          clearTimeout(timer);

          if (!res.ok) return null;
          const contentType = res.headers.get("content-type") || "";
          if (!contentType.startsWith("audio/")) return null;

          const usedModel = res.headers.get("x-tts-model");
          if (usedModel) setActiveTtsModel(usedModel);

          const blob = await res.blob();
          if (!blob || blob.size < 100) return null;

          const objectUrl = URL.createObjectURL(blob);
          audioBlobCacheRef.current.set(cacheKey, objectUrl);
          return objectUrl;
        } catch {
          return null;
        } finally {
          inFlightTtsRef.current.delete(cacheKey);
        }
      })();

      inFlightTtsRef.current.set(cacheKey, promise);
      return promise;
    },
    [],
  );

  // Fallback browser Web Speech playback
  const speakTurnBrowserFallback = useCallback(
    (index: number, sessionId: number, onAdvance: (nextIdx: number) => void) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        setIsPlaying(false);
        return;
      }

      const currentTurns = turnsRef.current;
      const turn = currentTurns[index];
      if (!turn) return;

      setAudioEngine("browser");
      window.speechSynthesis.cancel();

      const cleanedText = cleanSpokenText(turn.text);
      const utterance = new SpeechSynthesisUtterance(cleanedText);
      utterance.rate = Math.min(1.25, Math.max(0.85, speedRef.current));
      utterance.pitch = 1.0;
      utterance.volume = mutedRef.current ? 0 : 1.0;

      const voices = availableVoices.length > 0 ? availableVoices : window.speechSynthesis.getVoices();
      if (turn.speaker === "mentor") {
        const selected = voices.find((v) => v.voiceURI === mentorVoiceURI);
        utterance.voice =
          selected ||
          voices
            .filter((v) => isNaturalVoice(v))
            .sort((a, b) => scoreMentorVoice(b, studentVoiceURI) - scoreMentorVoice(a, studentVoiceURI))[0] ||
          null;
      } else {
        const selected = voices.find((v) => v.voiceURI === studentVoiceURI);
        utterance.voice =
          selected ||
          voices
            .filter((v) => isNaturalVoice(v))
            .sort((a, b) => scoreInquirerVoice(b, mentorVoiceURI) - scoreInquirerVoice(a, mentorVoiceURI))[0] ||
          null;
      }

      utterance.onstart = () => {
        if (playbackSessionIdRef.current !== sessionId) return;
        setHasStartedSpeaking(true);
      };

      utterance.onend = () => {
        if (playbackSessionIdRef.current !== sessionId || !isPlayingRef.current) return;
        onAdvance(index + 1);
      };

      utterance.onerror = (e) => {
        if (e.error === "canceled" || e.error === "interrupted") return;
        setIsPlaying(false);
      };

      window.speechSynthesis.speak(utterance);
    },
    [availableVoices, mentorVoiceURI, studentVoiceURI],
  );

  const computeTotalEstimatedDuration = useCallback((allTurns: SocraticTurn[]) => {
    const totalSegments = getTotalSegmentsShared(allTurns.length);
    let total = 0;
    for (let s = 0; s < totalSegments; s++) {
      const known = segmentDurationsRef.current.get(s);
      if (known && known > 0) {
        total += known;
      } else {
        const { slice } = getSegmentSlice(allTurns, s);
        const words = slice.reduce((sum, t) => sum + cleanSpokenText(t.text).split(/\s+/).length, 0);
        total += Math.max(8, Math.round(words / 2.5));
      }
    }
    return total;
  }, []);

  const computeSegmentOffsetSec = useCallback((allTurns: SocraticTurn[], segmentIndex: number) => {
    let offset = 0;
    for (let s = 0; s < segmentIndex; s++) {
      const known = segmentDurationsRef.current.get(s);
      if (known && known > 0) {
        offset += known;
      } else {
        const { slice } = getSegmentSlice(allTurns, s);
        const words = slice.reduce((sum, t) => sum + cleanSpokenText(t.text).split(/\s+/).length, 0);
        offset += Math.max(8, Math.round(words / 2.5));
      }
    }
    return offset;
  }, []);

  const speakTurn = useCallback(
    async (index: number) => {
      const currentTurns = turnsRef.current;
      if (index >= currentTurns.length) {
        setIsPlaying(false);
        setCurrentTurnIndex(0);
        setCurrentTimeSec(0);
        return;
      }

      const targetSegmentIdx = getSegmentIndexForTurn(index);
      const { startTurn, slice } = getSegmentSlice(currentTurns, targetSegmentIdx);
      const localTurnIdx = index - startTurn;
      const totalSegments = getTotalSegmentsShared(currentTurns.length);

      // Auto-scroll transcript to active turn
      setTimeout(() => {
        const activeEl = document.getElementById(`audio-turn-${index}`);
        if (activeEl) {
          activeEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
      }, 50);

      // If this exact segment is already loaded in our HTMLAudioElement, seek directly!
      if (
        audioElRef.current &&
        activeSegmentIdxRef.current === targetSegmentIdx &&
        Number.isFinite(audioElRef.current.duration) &&
        audioElRef.current.duration > 0
      ) {
        const offsets = buildTurnProgressOffsets(slice);
        const targetSec = (offsets[localTurnIdx] ?? 0) * audioElRef.current.duration;
        audioElRef.current.currentTime = targetSec;
        audioElRef.current.playbackRate = speedRef.current;
        audioElRef.current.muted = mutedRef.current;
        setCurrentTimeSec(segmentTimeOffsetRef.current + targetSec);
        try {
          await audioElRef.current.play();
          setHasStartedSpeaking(true);
          return;
        } catch {
          // fall through to reload segment
        }
      }

      stopAllAudio();
      const sessionId = playbackSessionIdRef.current;
      activeSegmentIdxRef.current = targetSegmentIdx;

      // Strict 1-request-at-a-time: fetch ONLY the current segment first (explicit user Play bypasses background 429 cooldown)
      setPodcastError(null);
      setIsSynthesizingAudio(true);
      const segmentUrl = await fetchSegmentNeuralAudioUrl(currentTurns, targetSegmentIdx, true);
      if (playbackSessionIdRef.current !== sessionId || !isPlayingRef.current) {
        setIsSynthesizingAudio(false);
        return;
      }
      setIsSynthesizingAudio(false);

      if (!segmentUrl) {
        // Never fall back to robotic browser speech — stop cleanly so user can retry
        setIsPlaying(false);
        if (lastTtsErrorKind === "quota") {
          setPodcastError(PODCAST_INSUFFICIENT_CREDITS_MSG);
          toast.error(PODCAST_INSUFFICIENT_CREDITS_MSG);
        } else {
          toast.error("Could not load natural studio voice right now. Please tap Play to retry.");
        }
        return;
      }

      setAudioEngine("neural");
      try {
        const audio = new Audio(segmentUrl);
        audio.playbackRate = speedRef.current;
        audio.muted = mutedRef.current;
        audioElRef.current = audio;

        const offsets = buildTurnProgressOffsets(slice);
        const baseOffsetSec = computeSegmentOffsetSec(currentTurns, targetSegmentIdx);
        segmentTimeOffsetRef.current = baseOffsetSec;

        audio.onloadedmetadata = () => {
          if (Number.isFinite(audio.duration) && audio.duration > 0) {
            segmentDurationsRef.current.set(targetSegmentIdx, audio.duration);
            setDurationSec(computeTotalEstimatedDuration(currentTurns));
            if (localTurnIdx > 0) {
              const targetSec = (offsets[localTurnIdx] ?? 0) * audio.duration;
              audio.currentTime = targetSec;
              setCurrentTimeSec(baseOffsetSec + targetSec);
            }
          }
        };

        let nextPrefetched = false;
        audio.onplaying = () => {
          if (playbackSessionIdRef.current !== sessionId) return;
          setHasStartedSpeaking(true);
          const initialTurn = slice[localTurnIdx] || slice[0];
          if (initialTurn) {
            setActiveSubtitle(pickSubtitleForTurnProgress(initialTurn.text, 0));
          }
          // Only queue the next segment AFTER the current segment has succeeded and started playing
          if (!nextPrefetched && targetSegmentIdx + 1 < totalSegments && Date.now() >= getTtsCooldownUntil()) {
            nextPrefetched = true;
            void fetchSegmentNeuralAudioUrl(currentTurns, targetSegmentIdx + 1);
          }
        };

        audio.ontimeupdate = () => {
          if (!audio.duration || !isPlayingRef.current) return;
          setCurrentTimeSec(baseOffsetSec + audio.currentTime);
          const ratio = audio.currentTime / audio.duration;
          let localActive = 0;
          for (let i = 0; i < offsets.length; i++) {
            if (ratio >= offsets[i]) localActive = i;
          }
          const globalActive = startTurn + localActive;
          if (globalActive !== currentTurnRef.current) {
            setCurrentTurnIndex(globalActive);
          }
          const turnObj = slice[localActive];
          if (turnObj) {
            const turnStart = offsets[localActive] ?? 0;
            const turnEnd = offsets[localActive + 1] ?? 1;
            const turnProgress = (ratio - turnStart) / Math.max(0.001, turnEnd - turnStart);
            const nextCue = pickSubtitleForTurnProgress(turnObj.text, turnProgress);
            setActiveSubtitle((prev) => (prev === nextCue ? prev : nextCue));
          }
        };

        audio.onended = () => {
          if (playbackSessionIdRef.current !== sessionId) return;
          const nextSegmentIdx = targetSegmentIdx + 1;
          if (nextSegmentIdx < totalSegments && isPlayingRef.current) {
            const { startTurn: nextStartTurn } = getSegmentSlice(currentTurns, nextSegmentIdx);
            setCurrentTurnIndex(nextStartTurn);
            void speakTurn(nextStartTurn);
          } else {
            setIsPlaying(false);
            setCurrentTurnIndex(0);
            setCurrentTimeSec(0);
            toast.success("Podcast episode completed!");
          }
        };

        audio.onerror = () => {
          if (playbackSessionIdRef.current !== sessionId) return;
          setIsPlaying(false);
        };

        await audio.play();
        setHasStartedSpeaking(true);
      } catch {
        setIsPlaying(false);
      }
    },
    [computeSegmentOffsetSec, computeTotalEstimatedDuration, fetchSegmentNeuralAudioUrl, stopAllAudio],
  );

  // Generate or load fact-first teachable conversation from cache
  const generateDialogue = useCallback(
    async (title: string, content: string, id?: string | null) => {
      setIsLoading(true);
      setHasStartedSpeaking(false);
      setActiveSubtitle("");
      setTurns([]);
      setCurrentTurnIndex(0);
      setCurrentTimeSec(0);
      setDurationSec(0);
      setIsPlaying(false);
      segmentUrlsRef.current.clear();
      segmentDurationsRef.current.clear();
      activeSegmentIdxRef.current = 0;
      segmentTimeOffsetRef.current = 0;
      stopAllAudio();

      const resolvedTitle = title || "Active Study Material";
      const cacheKey = buildPodcastCacheKey(resolvedTitle, content, id);
      const cached = localStorage.getItem(cacheKey);

      if (cached) {
        try {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setTurns(parsed);
            turnsRef.current = parsed;
            setCurrentTurnIndex(0);
            setIsLoading(false);
            setIsPlaying(true);
            isPlayingRef.current = true;
            setTimeout(() => void speakTurn(0), 20);
            return;
          }
        } catch {
          // regenerate
        }
      }

      try {
        const generatedTurns = await getOrGeneratePodcastTurnsScript(cacheKey, resolvedTitle, content);

        if (generatedTurns && generatedTurns.length > 0) {
          setTurns(generatedTurns);
          turnsRef.current = generatedTurns;
          localStorage.setItem(cacheKey, JSON.stringify(generatedTurns));
          setIsPlaying(true);
          isPlayingRef.current = true;
          setTimeout(() => void speakTurn(0), 20);
        } else {
          throw new Error("No conversation turns returned");
        }
      } catch {
        const fallbackTurns: SocraticTurn[] = [
          {
            speaker: "mentor",
            roleName: "Cynthia",
            text: `Hey everyone, welcome to The Pure Learn! I'm Cynthia, here with Joel. Picture this: the core ideas behind ${resolvedTitle} quietly power real-world systems making split-second decisions every single day, and once you see what's under the hood, the whole topic clicks.`,
          },
          {
            speaker: "student",
            roleName: "Joel",
            text: `Haha, love the energy, Cynthia! And honestly, it's way less intimidating than textbooks make it sound. Every complex system in ${resolvedTitle} really just boils down to a small set of foundational rules that turn inputs into predictable outcomes.`,
          },
          {
            speaker: "mentor",
            roleName: "Cynthia",
            text: `Heh, thank goodness for that! Because here's the trap most people fall into: memorizing surface terms instead of tracing how one step actually causes the next.`,
          },
          {
            speaker: "student",
            roleName: "Joel",
            text: `Exactly right, Cynthia. Change one variable or condition and the whole downstream behavior shifts in a measurable way—that cause-and-effect link is the real superpower to lock in for exams and real-world problems.`,
          },
        ];
        setTurns(fallbackTurns);
        turnsRef.current = fallbackTurns;
        setIsPlaying(true);
        isPlayingRef.current = true;
        setTimeout(() => void speakTurn(0), 80);
      } finally {
        setIsLoading(false);
      }
    },
    [speakTurn, stopAllAudio],
  );

  const openModal = useCallback(
    (material: { title: string; content: string; id?: string; canDownload?: boolean }) => {
      setPodcastError(null);
      setMaterialTitle(material.title || "Active Study Material");
      setMaterialContent(material.content || "");
      setMaterialId(material.id || null);
      setCanDownloadPodcast(Boolean(material.canDownload));
      setIsModalOpen(true);
      setIsPopupVisible(true);
      void generateDialogue(material.title, material.content, material.id);
    },
    [generateDialogue],
  );

  const downloadPodcast = useCallback(async () => {
    if (!canDownloadPodcast || isDownloadingPodcast) return;
    const currentTurns = turnsRef.current;
    if (!currentTurns || currentTurns.length === 0) {
      toast.error("Podcast script is not ready yet.");
      return;
    }

    const totalSegments = getTotalSegmentsShared(currentTurns.length);
    if (totalSegments === 0) return;

    setIsDownloadingPodcast(true);
    setDownloadProgress({ completed: 0, total: totalSegments });
    const toastId = toast.loading(`Preparing podcast download (0/${totalSegments})...`);

    try {
      const segmentBuffers: ArrayBuffer[] = [];

      for (let s = 0; s < totalSegments; s++) {
        let segUrl = segmentUrlsRef.current.get(s) || null;
        if (!segUrl) {
          segUrl = await fetchSegmentNeuralAudioUrl(currentTurns, s, true);
        }
        if (!segUrl) {
          throw new Error(
            lastTtsErrorKind === "quota"
              ? PODCAST_INSUFFICIENT_CREDITS_MSG
              : `Could not synthesize segment ${s + 1} of ${totalSegments}.`,
          );
        }

        const res = await fetch(segUrl);
        const buf = await res.arrayBuffer();
        segmentBuffers.push(buf);

        const doneCount = s + 1;
        setDownloadProgress({ completed: doneCount, total: totalSegments });
        toast.loading(`Preparing podcast download (${doneCount}/${totalSegments})...`, { id: toastId });
      }

      const combinedWav = stitchWavBuffers(segmentBuffers);
      if (!combinedWav) {
        throw new Error("Failed to stitch podcast audio segments.");
      }

      const safeName = (materialTitle || "purelearn-podcast")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 60) || "purelearn-podcast";

      const downloadUrl = URL.createObjectURL(combinedWav);
      const link = document.createElement("a");
      link.href = downloadUrl;
      link.download = `${safeName}-podcast.wav`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(downloadUrl), 10_000);

      toast.success("Podcast downloaded!", { id: toastId });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to download podcast.", { id: toastId });
    } finally {
      setIsDownloadingPodcast(false);
      setDownloadProgress(null);
    }
  }, [canDownloadPodcast, fetchSegmentNeuralAudioUrl, isDownloadingPodcast, materialTitle]);

  const closeModal = useCallback(() => {
    setIsModalOpen(false);
    setIsPopupVisible(true);
  }, []);

  const closePopup = useCallback(() => {
    stopAllAudio();
    setIsPlaying(false);
    setIsPopupVisible(false);
    setIsModalOpen(false);
  }, [stopAllAudio]);

  const reopenModal = useCallback(() => {
    setIsModalOpen(true);
  }, []);

  const togglePlay = useCallback(() => {
    const el = audioElRef.current;
    if (isPlaying) {
      if (el && el.src && !el.ended) {
        el.pause();
      } else {
        stopAllAudio();
      }
      setIsPlaying(false);
    } else {
      setIsPlaying(true);
      isPlayingRef.current = true;
      if (el && el.src && !el.ended && hasStartedSpeaking) {
        el.playbackRate = speedRef.current;
        el.muted = mutedRef.current;
        void el.play().catch(() => void speakTurn(currentTurnIndex));
      } else {
        void speakTurn(currentTurnIndex);
      }
    }
  }, [isPlaying, hasStartedSpeaking, currentTurnIndex, speakTurn, stopAllAudio]);

  const seekToTime = useCallback((seconds: number) => {
    const currentTurns = turnsRef.current;
    const totalDur = durationSec > 0 ? durationSec : computeTotalEstimatedDuration(currentTurns);
    if (totalDur <= 0 || currentTurns.length === 0) return;

    const clamped = Math.max(0, Math.min(totalDur, seconds));
    const totalSegments = getTotalSegmentsShared(currentTurns.length);
    let targetSeg = 0;
    let segStartSec = 0;
    for (let s = 0; s < totalSegments; s++) {
      const segDur = segmentDurationsRef.current.get(s) || Math.max(8, Math.round(
        getSegmentSlice(currentTurns, s).slice.reduce((sum, t) => sum + cleanSpokenText(t.text).split(/\s+/).length, 0) / 2.5,
      ));
      if (clamped < segStartSec + segDur || s === totalSegments - 1) {
        targetSeg = s;
        break;
      }
      segStartSec += segDur;
    }

    const el = audioElRef.current;
    if (el && activeSegmentIdxRef.current === targetSeg && Number.isFinite(el.duration) && el.duration > 0) {
      const localSec = Math.max(0, Math.min(el.duration, clamped - segStartSec));
      el.currentTime = localSec;
      setCurrentTimeSec(segStartSec + localSec);
      const { startTurn, slice } = getSegmentSlice(currentTurns, targetSeg);
      const offsets = buildTurnProgressOffsets(slice);
      const ratio = localSec / el.duration;
      let localActive = 0;
      for (let i = 0; i < offsets.length; i++) {
        if (ratio >= offsets[i]) localActive = i;
      }
      setCurrentTurnIndex(startTurn + localActive);
      const turnObj = slice[localActive];
      if (turnObj) {
        const turnStart = offsets[localActive] ?? 0;
        const turnEnd = offsets[localActive + 1] ?? 1;
        const turnProgress = (ratio - turnStart) / Math.max(0.001, turnEnd - turnStart);
        setActiveSubtitle(pickSubtitleForTurnProgress(turnObj.text, turnProgress));
      }
    } else {
      const ratio = clamped / totalDur;
      const idx = Math.min(currentTurns.length - 1, Math.floor(ratio * currentTurns.length));
      setCurrentTimeSec(clamped);
      setCurrentTurnIndex(idx);
      setIsPlaying(true);
      isPlayingRef.current = true;
      void speakTurn(idx);
    }
  }, [computeTotalEstimatedDuration, durationSec, speakTurn]);

  const nextTurn = useCallback(() => {
    if (currentTurnIndex < turns.length - 1) {
      const nextIdx = currentTurnIndex + 1;
      setCurrentTurnIndex(nextIdx);
      if (isPlaying) {
        void speakTurn(nextIdx);
      }
    }
  }, [currentTurnIndex, turns.length, isPlaying, speakTurn]);

  const prevTurn = useCallback(() => {
    if (currentTurnIndex > 0) {
      const prevIdx = currentTurnIndex - 1;
      setCurrentTurnIndex(prevIdx);
      if (isPlaying) {
        void speakTurn(prevIdx);
      }
    }
  }, [currentTurnIndex, isPlaying, speakTurn]);

  const restart = useCallback(() => {
    setCurrentTurnIndex(0);
    setCurrentTimeSec(0);
    if (isPlaying) {
      void speakTurn(0);
    } else if (audioElRef.current) {
      audioElRef.current.currentTime = 0;
    }
  }, [isPlaying, speakTurn]);

  const jumpToTurn = useCallback(
    (idx: number) => {
      setCurrentTurnIndex(idx);
      setIsPlaying(true);
      isPlayingRef.current = true;
      void speakTurn(idx);
    },
    [speakTurn],
  );

  const toggleMute = useCallback(() => {
    if (isMuted) {
      setIsMuted(false);
      mutedRef.current = false;
      if (audioElRef.current) {
        audioElRef.current.muted = false;
      } else if (isPlaying) {
        void speakTurn(currentTurnIndex);
      }
    } else {
      setIsMuted(true);
      mutedRef.current = true;
      if (audioElRef.current) {
        audioElRef.current.muted = true;
      } else if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    }
  }, [isMuted, isPlaying, currentTurnIndex, speakTurn]);

  const testNeuralVoice = useCallback(
    async (voiceName: string, isExpert: boolean = false) => {
      stopAllAudio();
      const phrase = isExpert
        ? "And here is the fascinating mechanism behind that fact: every frame is analyzed in parallel so the system reacts in milliseconds."
        : "Did you know that a Tesla processes video streams in under two seconds, allowing it to react to traffic in real time?";

      const url = await fetchNeuralAudioUrl(phrase, voiceName, isExpert ? "student" : "mentor");
      if (url) {
        setAudioEngine("neural");
        const audio = new Audio(url);
        audio.playbackRate = speedRef.current;
        audioElRef.current = audio;
        try {
          await audio.play();
          return;
        } catch {
          // fall through
        }
      }

      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        const utterance = new SpeechSynthesisUtterance(phrase);
        utterance.rate = speedRef.current;
        utterance.pitch = 1.0;
        window.speechSynthesis.speak(utterance);
      }
    },
    [fetchNeuralAudioUrl, stopAllAudio],
  );

  const testVoice = useCallback(
    (voiceURI: string, isStudent: boolean = false) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
      stopAllAudio();
      const voice = availableVoices.find((v) => v.voiceURI === voiceURI);
      const testPhrase = isStudent
        ? "And here is the fascinating mechanism behind that fact: every component works in parallel."
        : "Did you know that real-time systems process incoming streams in under two seconds?";
      const utterance = new SpeechSynthesisUtterance(testPhrase);
      utterance.rate = isStudent ? 0.98 : speedRef.current;
      utterance.pitch = 1.0;
      if (voice) utterance.voice = voice;
      window.speechSynthesis.speak(utterance);
    },
    [availableVoices, stopAllAudio],
  );

  return {
    isModalOpen,
    isPopupVisible,
    materialTitle,
    materialContent,
    materialId,
    canDownloadPodcast,
    isDownloadingPodcast,
    downloadProgress,
    downloadPodcast,
    isLoading,
    isSynthesizingAudio,
    hasStartedSpeaking,
    podcastError,
    audioEngine,
    turns,
    currentTurnIndex,
    activeSubtitle,
    currentTimeSec,
    durationSec,
    isPlaying,
    playbackSpeed,
    isMuted,
    availableVoices,
    filteredVoices,
    mentorNeuralVoice,
    studentNeuralVoice,
    setMentorNeuralVoice,
    setStudentNeuralVoice,
    ttsModel,
    setTtsModel,
    activeTtsModel,
    mentorVoiceURI,
    studentVoiceURI,
    showVoiceSettings,
    setShowVoiceSettings,
    setPlaybackSpeed,
    setMentorVoiceURI,
    setStudentVoiceURI,
    openModal,
    closeModal,
    closePopup,
    reopenModal,
    togglePlay,
    nextTurn,
    prevTurn,
    restart,
    jumpToTurn,
    seekToTime,
    toggleMute,
    testNeuralVoice,
    testVoice,
    regenerateDialogue: () => generateDialogue(materialTitle, materialContent, materialId),
  };
}

export type SocraticAudioSession = ReturnType<typeof useSocraticAudio>;
