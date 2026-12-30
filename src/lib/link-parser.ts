/**
 * Client-side URL / YouTube detection + cached server-side parsing helper.
 *
 * Ensures instant link recognition in chat and pristine YouTube transcript +
 * chapter + metadata extraction via `/api/parse-link` (zero CSP issues).
 */

export type ParsedLinkResult = {
  kind: "youtube" | "web";
  url: string;
  canonicalUrl: string;
  videoId?: string;
  title: string;
  author?: string;
  durationSeconds?: number;
  durationFormatted?: string;
  thumbnail?: string;
  chapters?: Array<{ time: string; title: string }>;
  hasTranscript: boolean;
  transcriptWordCount: number;
  markdown: string;
};

const YOUTUBE_ID_RE = /^[a-zA-Z0-9_-]{11}$/;

/**
 * Extracts a clean 11-character YouTube video ID from any YouTube URL format:
 * - https://www.youtube.com/watch?v=...
 * - https://youtu.be/...
 * - https://m.youtube.com/watch?v=...
 * - https://www.youtube.com/shorts/...
 * - https://www.youtube.com/live/...
 * - https://www.youtube.com/embed/...
 * - bare youtube.com/watch?v=... or youtu.be/...
 */
export function extractYouTubeVideoId(rawUrl: string): string | null {
  if (!rawUrl || typeof rawUrl !== "string") return null;
  try {
    const cleaned = rawUrl.trim().replace(/[.,;:!?)\]"'>]+$/, "");
    const normalized = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
    const u = new URL(normalized);
    const host = u.hostname.replace(/^www\./, "").replace(/^m\./, "").toLowerCase();

    if (host === "youtu.be") {
      const seg = u.pathname.split("/").filter(Boolean)[0] || "";
      return YOUTUBE_ID_RE.test(seg) ? seg : null;
    }

    if (host === "youtube.com" || host === "youtube-nocookie.com" || host === "music.youtube.com") {
      const vParam = u.searchParams.get("v");
      if (vParam && YOUTUBE_ID_RE.test(vParam)) return vParam;

      const parts = u.pathname.split("/").filter(Boolean);
      if (parts.length >= 2 && ["shorts", "live", "embed", "v"].includes(parts[0])) {
        if (YOUTUBE_ID_RE.test(parts[1])) return parts[1];
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function isYouTubeUrl(url: string): boolean {
  return Boolean(extractYouTubeVideoId(url));
}

/**
 * Detects HTTP(S) URLs as well as bare `www.` and `youtube.com` / `youtu.be` links
 * anywhere in a chat message, stripping trailing sentence punctuation cleanly.
 */
export function extractUrlsFromText(text: string): string[] {
  if (!text || typeof text !== "string") return [];
  const urlRe =
    /(?:https?:\/\/[^\s<>()]+|\b(?:www\.|(?:m\.)?youtube\.com\/|youtu\.be\/)[^\s<>()]+)/gi;
  const rawMatches = text.match(urlRe) || [];
  const seen = new Set<string>();
  const results: string[] = [];

  for (const raw of rawMatches) {
    const trimmed = raw.replace(/[.,;:!?)\]"'>]+$/, "");
    if (!trimmed) continue;
    const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    try {
      const u = new URL(normalized);
      if (u.protocol !== "http:" && u.protocol !== "https:") continue;
      if (!u.hostname.includes(".")) continue;
      if (!seen.has(normalized)) {
        seen.add(normalized);
        results.push(normalized);
      }
    } catch {
      // ignore invalid URLs
    }
  }

  return results;
}

const PARSED_LINK_CACHE = new Map<string, ParsedLinkResult>();
const IN_FLIGHT_LINK_PARSES = new Map<string, Promise<ParsedLinkResult | null>>();

export function getCachedParsedLink(url: string): ParsedLinkResult | null {
  const key = normalizeLinkCacheKey(url);
  return PARSED_LINK_CACHE.get(key) || null;
}

function normalizeLinkCacheKey(url: string): string {
  const ytId = extractYouTubeVideoId(url);
  if (ytId) return `yt:${ytId}`;
  return url.trim();
}

/**
 * Parses a YouTube or web URL via `/api/parse-link` with automatic in-flight
 * deduplication and in-memory caching so links pasted in chat are already parsed
 * before the student even hits Enter.
 */
export async function parseLinkViaServer(url: string): Promise<ParsedLinkResult | null> {
  const normalized = /^https?:\/\//i.test(url.trim()) ? url.trim() : `https://${url.trim()}`;
  const cacheKey = normalizeLinkCacheKey(normalized);

  const cached = PARSED_LINK_CACHE.get(cacheKey);
  if (cached) return cached;

  const inFlight = IN_FLIGHT_LINK_PARSES.get(cacheKey);
  if (inFlight) return inFlight;

  const promise = (async () => {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 16_000);
      const res = await fetch("/api/parse-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: normalized }),
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (!res.ok) return null;
      const data = (await res.json()) as ParsedLinkResult;
      if (data && typeof data.title === "string" && typeof data.markdown === "string") {
        PARSED_LINK_CACHE.set(cacheKey, data);
        return data;
      }
      return null;
    } catch {
      return null;
    } finally {
      IN_FLIGHT_LINK_PARSES.delete(cacheKey);
    }
  })();

  IN_FLIGHT_LINK_PARSES.set(cacheKey, promise);
  return promise;
}
