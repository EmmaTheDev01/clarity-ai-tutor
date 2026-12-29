import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import {
  generateGeminiStructured,
  getAiProxyEndpoint,
  fetchSystemApiKeyFromDb,
  getGeminiApiKey,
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

function getCustomAiKeyHeader(): Record<string, string> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  try {
    const key = getGeminiApiKey();
    if (key?.trim()) {
      headers["X-Custom-AI-Key"] = key.trim();
    }
  } catch {
    // ignore
  }
  return headers;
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
 * Custom Hook that manages an active Fact-First Podcast Audio session across both
 * the full-screen modal and the persistent mini popup docked on top of text input.
 * Uses studio-quality Gemini Neural TTS (/api/tts) with seamless prefetching and
 * automatic fallback to browser Web Speech when offline.
 */
export function useSocraticAudio() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isPopupVisible, setIsPopupVisible] = useState(false);

  const [materialTitle, setMaterialTitle] = useState("");
  const [materialContent, setMaterialContent] = useState("");
  const [materialId, setMaterialId] = useState<string | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [isSynthesizingAudio, setIsSynthesizingAudio] = useState(false);
  const [audioEngine, setAudioEngine] = useState<"neural" | "browser">("neural");
  const [turns, setTurns] = useState<SocraticTurn[]>([]);
  const [currentTurnIndex, setCurrentTurnIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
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

  // Audio playback & full-episode cache refs
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const audioBlobCacheRef = useRef<Map<string, string>>(new Map());
  const inFlightTtsRef = useRef<Map<string, Promise<string | null>>>(new Map());
  const playbackSessionIdRef = useRef<number>(0);
  const fullEpisodeUrlRef = useRef<string | null>(null);
  const fullEpisodeQuotaExceededRef = useRef<boolean>(false);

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

  // Cleanup blob URLs on unmount
  useEffect(() => {
    return () => {
      stopAllAudio();
      audioBlobCacheRef.current.forEach((url) => URL.revokeObjectURL(url));
      audioBlobCacheRef.current.clear();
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

  /**
   * Synthesizes the ENTIRE 2-speaker podcast (Female Host + Male Expert) in ONE single
   * `gemini-3.8-flash-tts` multi-speaker API request (18x fewer quota calls & much more natural
   * human back-and-forth!). Returns Blob URL or null if quota/network unavailable.
   */
  const fetchFullEpisodeNeuralAudioUrl = useCallback(
    async (episodeTurns: SocraticTurn[]): Promise<{ url: string | null; quotaExceeded?: boolean }> => {
      if (!episodeTurns || episodeTurns.length === 0) return { url: null };

      const scriptLines = episodeTurns.map((t) => {
        const speakerLabel = t.speaker === "mentor" ? "Host" : "Expert";
        return `${speakerLabel}: ${cleanSpokenText(t.text)}`;
      });
      const fullTranscript = scriptLines.join("\n").trim();
      if (!fullTranscript) return { url: null };

      const requestedModel = ttsModelRef.current;
      const hostVoice = mentorNeuralRef.current;
      const expertVoice = studentNeuralRef.current;
      const cacheKey = `full::${requestedModel}::${hostVoice}::${expertVoice}::${fullTranscript.slice(0, 120)}::${fullTranscript.length}`;

      const cached = audioBlobCacheRef.current.get(cacheKey);
      if (cached) return { url: cached };

      // Ensure DB-stored admin Gemini key (if any) is warmed before calling /api/tts
      if (!getGeminiApiKey()) {
        await fetchSystemApiKeyFromDb().catch(() => null);
      }

      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 55000);
        const res = await fetch(getTtsEndpoint(), {
          method: "POST",
          headers: getCustomAiKeyHeader(),
          body: JSON.stringify({
            text: fullTranscript,
            model: requestedModel,
            speakers: [
              { speaker: "Host", voiceName: hostVoice },
              { speaker: "Expert", voiceName: expertVoice },
            ],
          }),
          signal: controller.signal,
        });
        clearTimeout(timer);

        if (res.status === 429) {
          return { url: null, quotaExceeded: true };
        }
        if (!res.ok) return { url: null };

        const contentType = res.headers.get("content-type") || "";
        if (!contentType.startsWith("audio/")) return { url: null };

        const usedModel = res.headers.get("x-tts-model");
        if (usedModel) setActiveTtsModel(usedModel);

        const blob = await res.blob();
        if (!blob || blob.size < 100) return { url: null };

        const objectUrl = URL.createObjectURL(blob);
        audioBlobCacheRef.current.set(cacheKey, objectUrl);
        return { url: objectUrl };
      } catch {
        return { url: null };
      }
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
            headers: getCustomAiKeyHeader(),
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

  const speakTurn = useCallback(
    async (index: number) => {
      const currentTurns = turnsRef.current;
      if (index >= currentTurns.length) {
        setIsPlaying(false);
        setCurrentTurnIndex(0);
        return;
      }

      // Auto-scroll transcript to active turn
      setTimeout(() => {
        const activeEl = document.getElementById(`audio-turn-${index}`);
        if (activeEl) {
          activeEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
      }, 50);

      // If full-episode neural audio is already loaded in our HTMLAudioElement, seek directly!
      if (audioElRef.current && fullEpisodeUrlRef.current && audioElRef.current.duration > 0) {
        const offsets = buildTurnProgressOffsets(currentTurns);
        const targetRatio = offsets[index] ?? 0;
        audioElRef.current.currentTime = targetRatio * audioElRef.current.duration;
        audioElRef.current.playbackRate = speedRef.current;
        audioElRef.current.muted = mutedRef.current;
        try {
          await audioElRef.current.play();
          return;
        } catch {
          // fall through to fresh play
        }
      }

      stopAllAudio();
      const sessionId = playbackSessionIdRef.current;

      const advanceBrowserFallback = (nextIdx: number) => {
        if (playbackSessionIdRef.current !== sessionId || !isPlayingRef.current) return;
        if (nextIdx < turnsRef.current.length) {
          setCurrentTurnIndex(nextIdx);
          setTimeout(() => {
            if (playbackSessionIdRef.current === sessionId && isPlayingRef.current) {
              speakTurnBrowserFallback(nextIdx, sessionId, advanceBrowserFallback);
            }
          }, 300);
        } else {
          setIsPlaying(false);
          setCurrentTurnIndex(0);
          toast.success("Podcast episode completed!");
        }
      };

      // Try single-request full-episode multi-speaker Gemini neural audio first
      if (!fullEpisodeQuotaExceededRef.current) {
        setIsSynthesizingAudio(true);
        let episodeUrl = fullEpisodeUrlRef.current;
        let quotaHit = false;

        if (!episodeUrl) {
          const result = await fetchFullEpisodeNeuralAudioUrl(currentTurns);
          episodeUrl = result.url;
          quotaHit = Boolean(result.quotaExceeded);
          if (episodeUrl) {
            fullEpisodeUrlRef.current = episodeUrl;
          } else if (quotaHit) {
            fullEpisodeQuotaExceededRef.current = true;
            toast.warning(
              "Gemini Free Tier daily voice limit reached (10/day). Enable billing on your Gemini API key for unlimited studio human voices.",
              { duration: 6000 },
            );
          }
        }

        if (playbackSessionIdRef.current !== sessionId || !isPlayingRef.current) {
          setIsSynthesizingAudio(false);
          return;
        }
        setIsSynthesizingAudio(false);

        if (episodeUrl) {
          setAudioEngine("neural");
          try {
            const audio = new Audio(episodeUrl);
            audio.playbackRate = speedRef.current;
            audio.muted = mutedRef.current;
            audioElRef.current = audio;

            const offsets = buildTurnProgressOffsets(currentTurns);

            audio.onloadedmetadata = () => {
              if (index > 0 && audio.duration > 0) {
                audio.currentTime = (offsets[index] ?? 0) * audio.duration;
              }
            };

            audio.ontimeupdate = () => {
              if (!audio.duration || !isPlayingRef.current) return;
              const ratio = audio.currentTime / audio.duration;
              let activeIdx = 0;
              for (let i = 0; i < offsets.length; i++) {
                if (ratio >= offsets[i]) activeIdx = i;
              }
              if (activeIdx !== currentTurnRef.current) {
                setCurrentTurnIndex(activeIdx);
                const el = document.getElementById(`audio-turn-${activeIdx}`);
                el?.scrollIntoView({ behavior: "smooth", block: "nearest" });
              }
            };

            audio.onended = () => {
              if (playbackSessionIdRef.current !== sessionId) return;
              setIsPlaying(false);
              setCurrentTurnIndex(0);
              toast.success("Podcast episode completed!");
            };

            audio.onerror = () => {
              if (playbackSessionIdRef.current !== sessionId || !isPlayingRef.current) return;
              speakTurnBrowserFallback(index, sessionId, advanceBrowserFallback);
            };

            await audio.play();
            return;
          } catch {
            // Fall through cleanly if browser blocks playback
          }
        }
      }

      speakTurnBrowserFallback(index, sessionId, advanceBrowserFallback);
    },
    [fetchFullEpisodeNeuralAudioUrl, speakTurnBrowserFallback, stopAllAudio],
  );

  // Generate or load fact-first teachable conversation from cache
  const generateDialogue = useCallback(
    async (title: string, content: string, id?: string | null) => {
      setIsLoading(true);
      setTurns([]);
      setCurrentTurnIndex(0);
      setIsPlaying(false);
      fullEpisodeUrlRef.current = null;
      fullEpisodeQuotaExceededRef.current = false;
      stopAllAudio();

      const resolvedTitle = title || "Active Study Material";
      const contentSig = (content || "").slice(0, 60).replace(/[^a-zA-Z0-9]/g, "");
      const cacheKey = `notes_audio_v6_long_fun_${id || encodeURIComponent(resolvedTitle.slice(0, 30))}_${contentSig}`;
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
            setTimeout(() => void speakTurn(0), 80);
            return;
          }
        } catch {
          // regenerate
        }
      }

      try {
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

        const cleanContent = (content || "").slice(0, 6500);
        const prompt = `You are writing a full-length, laugh-out-loud, deeply teachable, studio-quality podcast episode (~5 to 8 minutes spoken) between two charismatic, witty human co-hosts who make complex topics feel effortless, vivid, and genuinely fun to listen to.

CRITICAL RULES:
1. START IMMEDIATELY WITH A JAW-DROPPING REAL-WORLD FACT ("Did you know..."):
   - Turn 1 MUST open straight into a striking, concrete, unforgettable real-world fact tied directly to "${resolvedTitle}" — ZERO boring intros like "Welcome to our breakdown today!"
   - Example vibe: "Did you know that a Tesla processes multi-camera video streams in under two seconds, allowing the car to react to traffic in real time?" — craft an equally punchy, true, specific "Did you know..." hook directly connected to "${resolvedTitle}".

2. FULL-LENGTH, RICH EPISODE (DO NOT MAKE IT SHORT!):
   - Generate **14 to 20 substantial conversational turns** so the episode feels like a real, complete podcast — NOT a rushed 30-second summary!
   - Each turn should be **4 to 6 natural, flowing spoken sentences** (~75 to 120 words per turn), giving concepts room to breathe with stories, analogies, humor, and crystal-clear explanations.

3. GENUINE HUMAN HUMOR, WIT & REAL CONVERSATIONAL BANTER:
   - Make it feel like two smart, funny friends recording a hit show (think Radiolab meets Ologies meets Veritasium):
     * **Host (speaker: "mentor", roleName: "Host")**: Brings wild real-world facts, relatable funny analogies (coffee shop queues, chaotic group projects, overconfident GPS, midnight cramming, etc.), playful reactions ("Wait—hold on, are you serious right now?", "Honestly, whoever named this concept woke up and chose chaos", "Okay, I'm never unseeing that image"), and keeps the energy electric.
     * **Expert (speaker: "student", roleName: "Expert")**: Riffing right back with dry wit, warm humor, vivid mental models, and crystal-clear breakdowns of the actual science, formulas, and mechanisms so the listener learns deeply without ever feeling lectured.
   - Use contractions ("don't", "it's", "that's", "here's"), natural spoken interjections, rhetorical pauses, and playful callbacks to earlier jokes or analogies in the episode!

4. FIVE-ACT EPISODE ARC (COVER EVERYTHING IN THE MATERIAL):
   - **Act 1 — The Fact Hook (Turns 1–2)**: Drop the mind-blowing "Did you know..." fact and reveal why this topic secretly runs the world around us.
   - **Act 2 — The Big Idea & Funny Analogy (Turns 3–6)**: Explain the foundational principles using an unforgettable, humorous everyday analogy.
   - **Act 3 — Under the Hood (Turns 7–12)**: Walk through ALL core mechanisms, technical details, formulas, or step-by-step logic from the material in plain, vivid spoken English.
   - **Act 4 — Myth-Busting & Classic Traps (Turns 13–15)**: Lightheartedly roast the classic mistakes and misconceptions students always fall for, and show how to dodge them effortlessly.
   - **Act 5 — Mic-Drop Takeaways (Final 2–3 Turns)**: Tie everything back to the opening fact with punchy, memorable exam & real-world takeaways that stick in the listener's head.

5. WRITTEN STRICTLY FOR THE EAR:
   - ABSOLUTELY NO MARKDOWN formatting, asterisks, hashes, bullet points, or stage directions in brackets/parentheses.
   - Translate symbols and formulas into natural spoken words (e.g., "squared", "divided by", "approaches zero").

Material Title: "${resolvedTitle}"
Study Material Content:
${cleanContent || "Foundational academic overview of " + resolvedTitle}`;

        const res = await generateGeminiStructured<{
          title: string;
          turns: SocraticTurn[];
        }>({
          systemInstruction:
            "You produce full-length (14-20 turns), witty, warm, deeply human and fact-first educational podcast conversations in valid JSON schema starting with a 'Did you know...' real-world fact.",
          prompt,
          responseSchema: schema,
          maxOutputTokens: 6144,
          temperature: 0.85,
        });

        if (res.data.turns && res.data.turns.length > 0) {
          setTurns(res.data.turns);
          turnsRef.current = res.data.turns;
          localStorage.setItem(cacheKey, JSON.stringify(res.data.turns));
          setIsPlaying(true);
          isPlayingRef.current = true;
          setTimeout(() => void speakTurn(0), 80);
        } else {
          throw new Error("No conversation turns returned");
        }
      } catch {
        const fallbackTurns: SocraticTurn[] = [
          {
            speaker: "mentor",
            roleName: "Host",
            text: `Did you know that the core ideas behind ${resolvedTitle} power real-world systems that make split-second decisions every single day? Once you see the mechanism underneath, the entire subject clicks into place.`,
          },
          {
            speaker: "student",
            roleName: "Expert",
            text: `Exactly, and here is why it works so reliably. Every complex system in ${resolvedTitle} breaks down into a small set of foundational rules that govern how inputs transform into predictable outputs.`,
          },
          {
            speaker: "mentor",
            roleName: "Host",
            text: `Here's the part most people miss when they first study this: memorizing the surface terms isn't enough. What actually matters is tracing cause and effect from one step to the next.`,
          },
          {
            speaker: "student",
            roleName: "Expert",
            text: `Right, when you change a single variable or condition, the entire downstream behavior shifts in a measurable way. That cause-and-effect link is the real takeaway you want locked in for exams and real-world problems.`,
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
    (material: { title: string; content: string; id?: string }) => {
      setMaterialTitle(material.title || "Active Study Material");
      setMaterialContent(material.content || "");
      setMaterialId(material.id || null);
      setIsModalOpen(true);
      setIsPopupVisible(true);
      void generateDialogue(material.title, material.content, material.id);
    },
    [generateDialogue],
  );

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
    if (isPlaying) {
      stopAllAudio();
      setIsPlaying(false);
    } else {
      setIsPlaying(true);
      isPlayingRef.current = true;
      void speakTurn(currentTurnIndex);
    }
  }, [isPlaying, currentTurnIndex, speakTurn, stopAllAudio]);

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
    if (isPlaying) {
      void speakTurn(0);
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
    isLoading,
    isSynthesizingAudio,
    audioEngine,
    turns,
    currentTurnIndex,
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
    toggleMute,
    testNeuralVoice,
    testVoice,
    regenerateDialogue: () => generateDialogue(materialTitle, materialContent, materialId),
  };
}

export type SocraticAudioSession = ReturnType<typeof useSocraticAudio>;
