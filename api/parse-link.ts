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

const YOUTUBE_ID_RE = /^[a-zA-Z0-9_-]{11}$/;

function extractYouTubeVideoId(rawUrl: string): string | null {
  try {
    const normalized = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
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

function isBlockedHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (
    h === "localhost" ||
    h === "0.0.0.0" ||
    h.endsWith(".local") ||
    h.endsWith(".internal") ||
    h === "[::1]"
  ) {
    return true;
  }
  // Block private IPv4 ranges (SSRF protection)
  if (/^(10\.|127\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h)) {
    return true;
  }
  return false;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, dec) => String.fromCharCode(Number(dec)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/\u200b/g, "");
}

function formatSeconds(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return "";
  const secs = Math.floor(totalSeconds);
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  if (h > 0) return `${h}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function extractChaptersFromDescription(description: string): Array<{ time: string; title: string }> {
  const chapters: Array<{ time: string; title: string }> = [];
  const seen = new Set<string>();
  for (const line of description.split("\n")) {
    const match = line.trim().match(/^\[?(\d{1,2}:\d{2}(?::\d{2})?)\]?\s*[-–—:|]?\s*(.+)$/);
    if (match) {
      const time = match[1];
      const title = match[2].replace(/^[-–—:|]\s*/, "").trim();
      if (title.length >= 2 && title.length <= 120 && !seen.has(`${time}-${title}`)) {
        seen.add(`${time}-${title}`);
        chapters.push({ time, title });
      }
    }
  }
  return chapters.slice(0, 40);
}

function extractBalancedJsonObject(html: string, marker: string): Record<string, any> | null {
  const idx = html.indexOf(marker);
  if (idx === -1) return null;
  const start = html.indexOf("{", idx + marker.length);
  if (start === -1) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < html.length && i < start + 600_000; i++) {
    const ch = html[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === "\\") {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === "{") {
      depth++;
    } else if (ch === "}") {
      depth--;
      if (depth === 0) {
        try {
          return JSON.parse(html.slice(start, i + 1));
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

type CaptionSegment = { startSec: number; text: string };

function parseXmlTranscript(xml: string): CaptionSegment[] {
  const segments: CaptionSegment[] = [];
  const tagRe = /<(?:text|p)\b([^>]*)>([\s\S]*?)<\/(?:text|p)>/gi;
  let match: RegExpExecArray | null;
  while ((match = tagRe.exec(xml)) !== null) {
    const attrs = match[1] || "";
    const rawBody = match[2] || "";
    const startMatch = attrs.match(/\b(?:start|t)="([\d.]+)"/i);
    const rawStart = startMatch ? Number(startMatch[1]) : 0;
    // `<p t="...">` uses milliseconds in srv3; `<text start="...">` uses seconds
    const startSec = /\bt="/i.test(attrs) ? rawStart / 1000 : rawStart;
    const text = decodeHtmlEntities(rawBody.replace(/<[^>]+>/g, " "))
      .replace(/\s+/g, " ")
      .trim();
    if (text) {
      segments.push({ startSec, text });
    }
  }
  return segments;
}

function parseJson3Transcript(json: any): CaptionSegment[] {
  const events = Array.isArray(json?.events) ? json.events : [];
  const segments: CaptionSegment[] = [];
  for (const ev of events) {
    if (!Array.isArray(ev?.segs)) continue;
    const text = ev.segs
      .map((s: any) => (typeof s?.utf8 === "string" ? s.utf8 : ""))
      .join("")
      .replace(/\s+/g, " ")
      .trim();
    if (text && text !== "\n") {
      segments.push({
        startSec: Number(ev.tStartMs || 0) / 1000,
        text,
      });
    }
  }
  return segments;
}

function groupSegmentsIntoParagraphs(segments: CaptionSegment[]): string {
  if (segments.length === 0) return "";
  const paragraphs: string[] = [];
  let bucketStart = segments[0].startSec;
  let bucketTexts: string[] = [];

  for (const seg of segments) {
    // Group into ~35–45 second readable study chunks
    if (bucketTexts.length > 0 && seg.startSec - bucketStart >= 40) {
      paragraphs.push(`**[${formatSeconds(bucketStart) || "0:00"}]** ${bucketTexts.join(" ")}`);
      bucketStart = seg.startSec;
      bucketTexts = [seg.text];
    } else {
      bucketTexts.push(seg.text);
    }
  }
  if (bucketTexts.length > 0) {
    paragraphs.push(`**[${formatSeconds(bucketStart) || "0:00"}]** ${bucketTexts.join(" ")}`);
  }
  return paragraphs.join("\n\n");
}

async function fetchCaptionSegments(captionTracks: any[]): Promise<CaptionSegment[]> {
  if (!Array.isArray(captionTracks) || captionTracks.length === 0) return [];

  // Prefer manual English -> auto English -> any manual -> first track
  const sorted = [...captionTracks].sort((a, b) => {
    const score = (t: any) => {
      const lang = String(t?.languageCode || "").toLowerCase();
      const isEn = lang === "en" || lang.startsWith("en-");
      const isAuto = t?.kind === "asr";
      if (isEn && !isAuto) return 4;
      if (isEn && isAuto) return 3;
      if (!isAuto) return 2;
      return 1;
    };
    return score(b) - score(a);
  });

  for (const track of sorted.slice(0, 3)) {
    const baseUrl = typeof track?.baseUrl === "string" ? track.baseUrl : "";
    if (!baseUrl) continue;

    // Try json3 first (cleanest structured captions), then fall back to XML
    try {
      const json3Url = baseUrl.includes("fmt=")
        ? baseUrl.replace(/fmt=[^&]+/, "fmt=json3")
        : `${baseUrl}&fmt=json3`;
      const r = await fetch(json3Url, {
        headers: { "User-Agent": "Mozilla/5.0 (compatible; PureLearnBot/1.0)" },
      });
      if (r.ok) {
        const text = await r.text();
        if (text.trim().startsWith("{")) {
          const segs = parseJson3Transcript(JSON.parse(text));
          if (segs.length > 0) return segs;
        } else if (text.includes("<text") || text.includes("<p")) {
          const segs = parseXmlTranscript(text);
          if (segs.length > 0) return segs;
        }
      }
    } catch {
      // try XML fallback below
    }

    try {
      const r = await fetch(baseUrl, {
        headers: { "User-Agent": "Mozilla/5.0 (compatible; PureLearnBot/1.0)" },
      });
      if (r.ok) {
        const xml = await r.text();
        const segs = parseXmlTranscript(xml);
        if (segs.length > 0) return segs;
      }
    } catch {
      // continue to next track
    }
  }

  return [];
}

async function fetchYouTubeInnertubePlayer(videoId: string): Promise<Record<string, any> | null> {
  try {
    const r = await fetch("https://www.youtube.com/youtubei/v1/player?prettyPrint=false", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "com.google.android.youtube/19.29.37 (Linux; U; Android 14) gzip",
      },
      body: JSON.stringify({
        context: {
          client: {
            clientName: "ANDROID",
            clientVersion: "19.29.37",
            androidSdkVersion: 34,
            hl: "en",
            gl: "US",
          },
        },
        videoId,
      }),
    });
    if (r.ok) {
      return (await r.json()) as Record<string, any>;
    }
  } catch {
    // ignore
  }
  return null;
}

async function parseYouTubeVideo(videoId: string, originalUrl: string) {
  const canonicalUrl = `https://www.youtube.com/watch?v=${videoId}`;
  const thumbnail = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

  let title = "";
  let author = "";
  let description = "";
  let durationSeconds = 0;
  let captionTracks: any[] = [];

  // 1. Fetch YouTube oEmbed + watch HTML + Innertube player in parallel for maximum reliability & speed
  const [oembedRes, watchRes, innertubeData] = await Promise.allSettled([
    fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(canonicalUrl)}&format=json`),
    fetch(canonicalUrl, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        "Accept-Language": "en-US,en;q=0.9",
      },
    }),
    fetchYouTubeInnertubePlayer(videoId),
  ]);

  if (oembedRes.status === "fulfilled" && oembedRes.value.ok) {
    try {
      const oe = (await oembedRes.value.json()) as { title?: string; author_name?: string };
      if (oe.title) title = oe.title.trim();
      if (oe.author_name) author = oe.author_name.trim();
    } catch {
      // ignore
    }
  }

  let playerResponse: Record<string, any> | null =
    innertubeData.status === "fulfilled" ? innertubeData.value : null;

  if (watchRes.status === "fulfilled" && watchRes.value.ok) {
    try {
      const html = await watchRes.value.text();
      const webPlayer =
        extractBalancedJsonObject(html, "ytInitialPlayerResponse =") ||
        extractBalancedJsonObject(html, "var ytInitialPlayerResponse =");
      if (webPlayer) {
        if (!playerResponse?.captions?.playerCaptionsTracklistRenderer?.captionTracks?.length) {
          playerResponse = webPlayer;
        }
        const vd = webPlayer.videoDetails;
        if (vd) {
          if (!title && vd.title) title = String(vd.title).trim();
          if (!author && vd.author) author = String(vd.author).trim();
          if (!description && vd.shortDescription) description = String(vd.shortDescription).trim();
          if (!durationSeconds && vd.lengthSeconds) durationSeconds = Number(vd.lengthSeconds) || 0;
        }
      }
      if (!title) {
        const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
        if (titleMatch?.[1]) {
          title = decodeHtmlEntities(titleMatch[1]).replace(/\s*-\s*YouTube\s*$/i, "").trim();
        }
      }
    } catch {
      // ignore
    }
  }

  if (playerResponse) {
    const vd = playerResponse.videoDetails;
    if (vd) {
      if (!title && vd.title) title = String(vd.title).trim();
      if (!author && vd.author) author = String(vd.author).trim();
      if (!description && vd.shortDescription) description = String(vd.shortDescription).trim();
      if (!durationSeconds && vd.lengthSeconds) durationSeconds = Number(vd.lengthSeconds) || 0;
    }
    const tracks = playerResponse.captions?.playerCaptionsTracklistRenderer?.captionTracks;
    if (Array.isArray(tracks) && tracks.length > 0) {
      captionTracks = tracks;
    }
  }

  const segments = await fetchCaptionSegments(captionTracks);
  const formattedTranscript = groupSegmentsIntoParagraphs(segments);
  const chapters = extractChaptersFromDescription(description);
  const durationFormatted = formatSeconds(durationSeconds);
  const resolvedTitle = title || `YouTube Video (${videoId})`;
  const transcriptWordCount = formattedTranscript
    ? formattedTranscript.split(/\s+/).filter(Boolean).length
    : 0;

  const sections: string[] = [
    `# ${resolvedTitle}`,
    [
      author ? `**Channel:** ${author}` : "",
      durationFormatted ? `**Duration:** ${durationFormatted}` : "",
      `**Source:** ${canonicalUrl}`,
    ]
      .filter(Boolean)
      .join(" · "),
  ];

  if (chapters.length > 0) {
    sections.push(
      `## Video Chapters & Timestamps\n${chapters.map((c) => `- **${c.time}** — ${c.title}`).join("\n")}`,
    );
  }

  if (description) {
    const cleanDesc = description.slice(0, 2500).trim();
    sections.push(`## Video Description\n${cleanDesc}`);
  }

  if (formattedTranscript) {
    // Preserve up to 32,000 chars of real timestamped transcript so long lectures are covered thoroughly
    sections.push(`## Full Video Transcript\n${formattedTranscript.slice(0, 32_000)}`);
  }

  return {
    kind: "youtube" as const,
    url: originalUrl,
    canonicalUrl,
    videoId,
    title: resolvedTitle,
    author,
    durationSeconds,
    durationFormatted,
    thumbnail,
    chapters,
    hasTranscript: Boolean(formattedTranscript),
    transcriptWordCount,
    markdown: sections.join("\n\n").trim(),
  };
}

async function parseWebArticle(rawUrl: string) {
  const normalized = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
  const parsed = new URL(normalized);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only HTTP/HTTPS links are supported.");
  }
  if (isBlockedHost(parsed.hostname)) {
    throw new Error("Local or private network URLs are not permitted.");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);
  try {
    const res = await fetch(normalized, {
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.8",
      },
    });
    clearTimeout(timeout);

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const contentType = (res.headers.get("content-type") || "").toLowerCase();
    const rawBody = (await res.text()).slice(0, 300_000);

    if (contentType.includes("text/plain") || contentType.includes("text/markdown")) {
      const title = parsed.pathname.split("/").filter(Boolean).pop() || parsed.hostname;
      return {
        kind: "web" as const,
        url: normalized,
        canonicalUrl: normalized,
        title,
        author: parsed.hostname.replace(/^www\./, ""),
        hasTranscript: false,
        transcriptWordCount: rawBody.split(/\s+/).filter(Boolean).length,
        markdown: `# ${title}\n\n**Source:** ${normalized}\n\n${rawBody.slice(0, 24_000)}`,
      };
    }

    const ogTitle =
      rawBody.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
      rawBody.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:title["']/i)?.[1];
    const htmlTitle = rawBody.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
    const metaDesc =
      rawBody.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
      rawBody.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i)?.[1];

    const title = decodeHtmlEntities((ogTitle || htmlTitle || parsed.hostname).trim()).slice(0, 140);
    const desc = metaDesc ? decodeHtmlEntities(metaDesc.trim()) : "";

    // Extract clean main text content
    const bodyMatch = rawBody.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i) ||
      rawBody.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i) ||
      rawBody.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
    const region = bodyMatch ? bodyMatch[1] : rawBody;
    const textBody = decodeHtmlEntities(
      region
        .replace(/<(script|style|noscript|svg|nav|footer|header|aside|form)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
        .replace(/<\/(p|div|h1|h2|h3|h4|h5|h6|li|tr|blockquote|section)>/gi, "\n")
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<[^>]+>/g, " "),
    )
      .replace(/[ \t]+/g, " ")
      .replace(/\n\s*\n+/g, "\n\n")
      .trim()
      .slice(0, 24_000);

    const sections = [
      `# ${title}`,
      `**Source:** ${normalized}`,
      desc ? `## Overview\n${desc}` : "",
      textBody ? `## Extracted Content\n${textBody}` : "",
    ].filter(Boolean);

    return {
      kind: "web" as const,
      url: normalized,
      canonicalUrl: normalized,
      title,
      author: parsed.hostname.replace(/^www\./, ""),
      hasTranscript: false,
      transcriptWordCount: textBody.split(/\s+/).filter(Boolean).length,
      markdown: sections.join("\n\n").trim(),
    };
  } finally {
    clearTimeout(timeout);
  }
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
    const body = (await req.json()) as { url?: string };
    const rawUrl = String(body?.url || "").trim();
    if (!rawUrl) {
      return new Response(JSON.stringify({ error: "URL is required." }), {
        status: 400,
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }

    const videoId = extractYouTubeVideoId(rawUrl);
    const result = videoId
      ? await parseYouTubeVideo(videoId, rawUrl)
      : await parseWebArticle(rawUrl);

    return new Response(JSON.stringify(result), {
      status: 200,
      headers: {
        ...cors,
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "private, max-age=600",
      },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({
        error: err instanceof Error ? err.message : "Could not parse link.",
      }),
      {
        status: 422,
        headers: { ...cors, "Content-Type": "application/json" },
      },
    );
  }
}
