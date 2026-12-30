import { FileText, File, Image, Link, Mic, Presentation, Video, Youtube } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { CacheManager } from "@/lib/cache";
import { isIpynbFile, parseIpynbSafely, MAX_IPYNB_BYTES } from "@/lib/ipynb-parser";
import { extractYouTubeVideoId, parseLinkViaServer } from "@/lib/link-parser";

export type MaterialType =
  "PDF" | "Word" | "Image" | "Slides" | "Audio" | "Video" | "YouTube" | "Link" | "Text" | "File";

export type LearningMaterial = {
  id: string;
  title: string;
  type: MaterialType;
  size: string;
  updated: string;
  url?: string | null;
  content?: string | null;
  storagePath?: string | null;
  mimeType?: string | null;
  fileSize?: number | null;
  uploadedBy?: string | null;
  icon: typeof FileText;
  pinned?: boolean;
};

type MaterialRow = {
  id: string;
  title: string;
  type?: string | null;
  material_type?: string | null;
  url?: string | null;
  content?: string | null;
  storage_path?: string | null;
  mime_type?: string | null;
  file_size?: number | null;
  uploaded_by?: string | null;
  user_id?: string | null;
  updated_at?: string | null;
  created_at?: string | null;
  pinned?: boolean | null;
};

const readableBytes = (bytes?: number | null) => {
  if (!bytes) return "Linked source";
  const units = ["B", "KB", "MB", "GB"];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value.toFixed(value >= 10 || unit === 0 ? 0 : 1)} ${units[unit]}`;
};

const PINNED_MATERIALS_STORAGE_KEY = "clarity_material_pins";

const getPinnedMaterialIds = (): string[] => {
  if (typeof window === "undefined" || !window.localStorage) return [];
  const raw = window.localStorage.getItem(PINNED_MATERIALS_STORAGE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as string[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const setPinnedMaterialIds = (ids: string[]) => {
  if (typeof window === "undefined" || !window.localStorage) return;
  window.localStorage.setItem(PINNED_MATERIALS_STORAGE_KEY, JSON.stringify(ids));
};

export const getMaterialIcon = (type?: string) => {
  if (type === "YouTube") return Youtube;
  if (type === "Slides") return Presentation;
  if (type === "Audio") return Mic;
  if (type === "Video") return Video;
  if (type === "Image") return Image;
  if (type === "Link") return Link;
  if (type === "Word" || type === "File") return File;
  return FileText;
};

export const detectMaterialType = (input: {
  file?: File;
  link?: string;
  content?: string;
}): MaterialType => {
  const file = input.file;
  const link = input.link?.trim().toLowerCase();

  if (link) {
    if (link.includes("youtube.com") || link.includes("youtu.be")) return "YouTube";
    return "Link";
  }

  if (!file) return input.content?.trim() ? "Text" : "File";

  const name = file.name.toLowerCase();
  const mime = file.type.toLowerCase();
  if (mime.includes("pdf") || name.endsWith(".pdf")) return "PDF";
  if (mime.includes("word") || name.endsWith(".doc") || name.endsWith(".docx")) return "Word";
  if (mime.startsWith("image/")) return "Image";
  if (mime.startsWith("audio/")) return "Audio";
  if (mime.startsWith("video/")) return "Video";
  if (mime.includes("presentation") || name.endsWith(".ppt") || name.endsWith(".pptx"))
    return "Slides";
  if (mime.startsWith("text/") || name.endsWith(".md") || name.endsWith(".txt") || isIpynbFile(file)) return "Text";
  return "File";
};

export const mapMaterialRow = (item: MaterialRow): LearningMaterial => {
  const type = (item.type || item.material_type || "File") as MaterialType;
  const pinnedIds = getPinnedMaterialIds();
  return {
    id: item.id,
    title: item.title,
    type,
    size: item.file_size
      ? readableBytes(item.file_size)
      : item.url
        ? "Linked source"
        : "Text material",
    updated: new Date(item.updated_at || item.created_at || Date.now()).toLocaleDateString(),
    url: item.url,
    content: item.content,
    storagePath: item.storage_path,
    mimeType: item.mime_type,
    fileSize: item.file_size,
    uploadedBy: item.uploaded_by || item.user_id || null,
    icon: getMaterialIcon(type),
    pinned: typeof item.pinned === "boolean" ? item.pinned : pinnedIds.includes(item.id),
  };
};

export async function renameMaterial(id: string, title: string) {
  const { error } = await supabase.from("materials").update({ title }).eq("id", id);
  if (error) throw error;
  return true;
}

export async function deleteMaterial(id: string) {
  const { error } = await supabase.from("materials").delete().eq("id", id);
  if (error) throw error;
  return true;
}

export async function togglePinMaterial(id: string, pinned: boolean) {
  try {
    const { error } = await supabase.from("materials").update({ pinned }).eq("id", id);
    if (error) {
      const message = error.message || "";
      if (message.includes("pinned") || message.includes("column")) {
        const pinnedIds = getPinnedMaterialIds();
        const nextIds = pinned ? [...new Set([...pinnedIds, id])] : pinnedIds.filter((itemId) => itemId !== id);
        setPinnedMaterialIds(nextIds);
        return false;
      }
      throw error;
    }
    const pinnedIds = getPinnedMaterialIds();
    const nextIds = pinned ? [...new Set([...pinnedIds, id])] : pinnedIds.filter((itemId) => itemId !== id);
    setPinnedMaterialIds(nextIds);
    return true;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes("pinned") || message.includes("column")) {
      const pinnedIds = getPinnedMaterialIds();
      const nextIds = pinned ? [...new Set([...pinnedIds, id])] : pinnedIds.filter((itemId) => itemId !== id);
      setPinnedMaterialIds(nextIds);
      return false;
    }
    throw error;
  }
}

/**
 * Fast local session lookup (0ms network latency when a valid JWT is cached),
 * falling back to `getUser()` only if no local session is present.
 */
async function getAuthenticatedUserId(): Promise<string> {
  const { data: sessionData } = await supabase.auth.getSession();
  if (sessionData?.session?.user?.id) {
    return sessionData.session.user.id;
  }
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData?.user?.id) {
    throw new Error("Please sign in before continuing.");
  }
  return authData.user.id;
}

export async function createGeneralChatMaterial() {
  const userId = await getAuthenticatedUserId();

  const { data: existing } = await supabase
    .from("materials")
    .select("*")
    .eq("title", "General Chat")
    .eq("uploaded_by", userId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (existing) return mapMaterialRow(existing);

  const { data, error } = await supabase
    .from("materials")
    .insert({
      title: "General Chat",
      type: "Text",
      content: "General chat workspace",
      uploaded_by: userId,
      source_kind: "text",
    })
    .select("*")
    .single();

  if (error) throw error;
  // Notify UI that materials changed
  try {
    CacheManager.invalidate("materials_");
    notifyMaterialsUpdated();
  } catch {
    // best-effort cache invalidation
  }
  return mapMaterialRow(data);
}

export async function createNewChatSession(title?: string) {
  const userId = await getAuthenticatedUserId();

  const finalTitle = title?.trim() || `General Chat (${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })})`;

  const { data, error } = await supabase
    .from("materials")
    .insert({
      title: finalTitle,
      type: "Text",
      content: "General chat workspace",
      uploaded_by: userId,
      source_kind: "text",
    })
    .select("*")
    .single();

  if (error) throw error;
  // Notify UI that materials changed
  try {
    CacheManager.invalidate("materials_");
    notifyMaterialsUpdated();
  } catch {
    // best-effort cache invalidation
  }
  return mapMaterialRow(data);
}

import { generateGeminiText, generateGeminiMultimodal } from "./gemini";

const cleanFileName = (name: string) => name.replace(/[^a-zA-Z0-9._-]/g, "-").replace(/-+/g, "-");

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      const result = reader.result as string;
      const base64 = result.split(",")[1];
      resolve(base64);
    };
    reader.onerror = (error) => reject(error);
  });
}

export async function extractContentFromFile(file: File): Promise<string> {
  if (isIpynbFile(file)) {
    if (file.size > MAX_IPYNB_BYTES) {
      throw new Error("Jupyter Notebook exceeds the 10 MB size limit.");
    }
    const raw = await file.text();
    return parseIpynbSafely(raw, file.name);
  }

  if (
    file.type.startsWith("text/") ||
    file.name.endsWith(".txt") ||
    file.name.endsWith(".md")
  ) {
    return await file.text();
  }

  const base64 = await fileToBase64(file);

  if (file.type === "application/pdf" || file.name.endsWith(".pdf")) {
    const prompt = `You are a world-class professor creating comprehensive lecture notes from a PDF document.

## YOUR TASK:
Produce **extensive, richly formatted study notes** from this PDF that a university student can use to deeply understand and master the material.

## STRUCTURE YOUR OUTPUT AS FOLLOWS:

### 1. Overview & Big Picture
Begin with a high-level summary of what this document covers and why it matters. Use *italics* for key themes and **bold** for the most important ideas.

### 2. Core Theory & Concepts
For each major concept or topic in the document:
- Explain the **theory and underlying principles** in depth — the *why* before the *how*.
- Define all key terms in **bold** when first introduced.
- Use headings (\`## Topic\`, \`### Subtopic\`) to organize sections logically.

### 3. Formulas, Equations & Definitions
Present all relevant formulas and formal definitions in clearly labeled blocks. Explain every symbol and variable.

### 4. Key Examples & Applications
Walk through illustrative examples from the document. Explain the reasoning step-by-step.

### 5. Summary & Key Takeaways
End with a bulleted list of the most important things to remember from this document.

Use clean markdown formatting throughout. Be thorough — these notes should leave nothing important unexplained.`;
    try {
      const result = await generateGeminiMultimodal(prompt, base64, "application/pdf", 4096);
      if (result?.text) return result.text;
    } catch (err) {
      try {
        const text = await file.text();
        if (text && text.trim().length > 30) return text;
      } catch {}
      return `[Supplemental Attachment: ${file.name} - Attached to this study material]`;
    }
  }

  if (file.type.startsWith("image/")) {
    const prompt = `You are a world-class professor analysing an image or diagram.

## YOUR TASK:
Generate **extensive, richly formatted study notes** that help a student deeply understand everything in this image.

## STRUCTURE YOUR OUTPUT AS FOLLOWS:

### 1. What This Shows — Big Picture
Describe what the image or diagram represents and why it is significant. Use **bold** for key concepts and *italics* for emphasis.

### 2. Theory Behind the Visual
Explain the *underlying theory or concept* this image is illustrating. Go deep — do not just describe what is visible; explain what it *means*.

### 3. Key Terms & Definitions
List and define every important term, label, or symbol visible in the image. Use **bold** for each term.

### 4. Step-by-Step Walkthrough
Walk through the image in logical order, explaining each component or step in a narrative teaching voice.

### 5. Real-World Connections & Applications
Where and how is this concept or diagram used in practice?

Use clean markdown formatting throughout.`;
    const result = await generateGeminiMultimodal(prompt, base64, file.type, 3000);
    return result.text;
  }

  if (file.type.startsWith("audio/")) {
    const prompt = `You are a world-class professor creating lecture notes from an audio recording.

## YOUR TASK:
Produce **extensive, richly formatted study notes** based on the content of this audio.

## STRUCTURE YOUR OUTPUT AS FOLLOWS:

### 1. Overview
What is this audio about? What are the main themes? Use **bold** for core topics and *italics* for emphasis.

### 2. Core Theory & Ideas
For each major idea or topic discussed in the audio:
- Explain the **theory** in depth — the *why* before the *how*.
- Define key terms in **bold** when first introduced.
- Use headings to separate distinct topics.

### 3. Formulas, Equations & Definitions
If any are mentioned or implied, present them clearly with explanations of every symbol.

### 4. Examples & Illustrations
Summarize any examples, stories, or case studies used in the audio.

### 5. Key Takeaways
A bulleted list of the most important things to remember.

Use clean markdown formatting throughout. Be thorough.`;
    const result = await generateGeminiMultimodal(prompt, base64, file.type, 3000);
    return result.text;
  }

  if (file.type.startsWith("video/")) {
    const prompt = `You are a world-class professor creating lecture notes from a video clip.

## YOUR TASK:
Generate **extensive, richly formatted study notes** from this video's content.

## STRUCTURE YOUR OUTPUT AS FOLLOWS:

### 1. Overview & Context
What does this video cover? What is the main educational purpose? Use **bold** for key topics and *italics* for critical ideas.

### 2. Core Theory & Concepts
For each concept covered:
- Explain the **underlying theory** — the *why* before the *how*.
- Define all key terms in **bold** on first use.
- Organize with clear headings and subheadings.

### 3. Formulas, Equations & Definitions
List and explain any formulas, equations, or formal definitions clearly.

### 4. Visual Elements & Demonstrations
Describe and explain any visual demonstrations, diagrams, or worked examples shown in the video.

### 5. Summary & Takeaways
A concise bulleted summary of the most important learnings.

Use clean markdown formatting throughout. Be as thorough as possible.`;
    const result = await generateGeminiMultimodal(prompt, base64, file.type, 3000);
    return result.text;
  }

  // Fallback: try plain text extraction
  try {
    return await file.text();
  } catch {
    return `[Attached supplemental file: ${file.name}]`;
  }
}

/**
 * Parses and returns all supplemental attachments added to a learning material's content.
 */
export function getMaterialAttachments(content?: string | null): Array<{ name: string; content: string }> {
  if (!content) return [];
  const regex = /(?:^|\n+)---\n+### Supplemental Attachment:\s*([^\n]+)\n+([\s\S]*?)(?=(?:\n+---\n+### Supplemental Attachment:)|$)/g;
  const attachments: Array<{ name: string; content: string }> = [];
  let m: RegExpExecArray | null;
  while ((m = regex.exec(content)) !== null) {
    attachments.push({
      name: m[1].trim(),
      content: m[2].trim(),
    });
  }
  return attachments;
}

/**
 * Returns the base material content excluding any appended supplemental attachments.
 */
export function getBaseMaterialContent(content?: string | null): string {
  if (!content) return "";
  const idx = content.indexOf("\n\n---\n\n### Supplemental Attachment:");
  if (idx !== -1) {
    return content.slice(0, idx).trim();
  }
  const altIdx = content.indexOf("---\n### Supplemental Attachment:");
  if (altIdx !== -1) {
    return content.slice(0, altIdx).trim();
  }
  return content.trim();
}

export type UploadProgressEvent = {
  stage: "uploading" | "saving" | "ready" | "enriching";
  percent: number;
  label: string;
};

/**
 * Appends an uploaded file to an existing learning material without escalating to a new material.
 * Runs storage preservation and content extraction in parallel for minimal latency.
 */
export async function appendFileToCurrentMaterial({
  file,
  materialId,
  currentContent,
  currentTitle,
}: {
  file: File;
  materialId: string;
  currentContent?: string | null;
  currentTitle?: string;
}): Promise<{ updatedContent: string; extractedText: string }> {
  const userId = await getAuthenticatedUserId();

  const storagePath = `${userId}/${Date.now()}-${cleanFileName(file.name)}`;

  // Run cloud storage upload and content extraction in parallel
  const [, extractedText] = await Promise.all([
    supabase.storage
      .from("study-files")
      .upload(storagePath, file, {
        cacheControl: "3600",
        upsert: false,
        contentType: file.type || undefined,
      })
      .catch(() => null),
    extractContentFromFile(file),
  ]);

  // Append to existing material content
  const appendix = `\n\n---\n\n### Supplemental Attachment: ${file.name}\n\n${extractedText}`;
  const updatedContent = `${(currentContent || "").trim()}${appendix}`.trim();

  // Update the material record in Supabase (WITHOUT creating a new row)
  await supabase
    .from("materials")
    .update({
      content: updatedContent,
      updated_at: new Date().toISOString(),
    })
    .eq("id", materialId);

  // Invalidate caches
  try {
    CacheManager.invalidate("materials_");
    CacheManager.invalidate("index_dashboard_");
  } catch {}

  return { updatedContent, extractedText };
}

function isPlainTextFile(file: File): boolean {
  return (
    file.type.startsWith("text/") ||
    file.name.toLowerCase().endsWith(".txt") ||
    file.name.toLowerCase().endsWith(".md") ||
    isIpynbFile(file)
  );
}

async function enrichMaterialInBackground({
  savedId,
  savedTitle,
  savedType,
  userId,
  file,
  link,
  initialContent,
}: {
  savedId: string;
  savedTitle: string;
  savedType: string;
  userId: string;
  file?: File | null;
  link?: string;
  initialContent: string | null;
}) {
  try {
    let baseContent = initialContent;

    // Step 1: Extract full AI study notes for binary files (PDF, Image, Audio, Video) or links
    if (file && !isPlainTextFile(file)) {
      try {
        const extracted = await extractContentFromFile(file);
        if (extracted && extracted.trim()) {
          baseContent = extracted.trim();
          await supabase
            .from("materials")
            .update({ content: baseContent, updated_at: new Date().toISOString() })
            .eq("id", savedId);

          CacheManager.invalidate("materials_");
          CacheManager.invalidate(`material_${savedId}`);
          if (typeof window !== "undefined") {
            window.dispatchEvent(
              new CustomEvent("materials:enriched", {
                detail: { id: savedId, content: baseContent },
              }),
            );
          }
        }
      } catch {
        // Keep the instant stub content if multimodal extraction fails
      }
    } else if (link) {
      try {
        const ytId = extractYouTubeVideoId(link);
        if (ytId) {
          const canonicalYtUrl = `https://www.youtube.com/watch?v=${ytId}`;
          const existingMeta = baseContent ? `\n\nExtracted Video Metadata & Chapters:\n${baseContent.slice(0, 6000)}` : "";
          const ytPrompt = `You are a world-class professor creating a pristine, complete, 100% accurate study guide by watching and listening to this YouTube video.

**Video Title:** ${savedTitle}
**Video URL:** ${canonicalYtUrl}${existingMeta}

## YOUR TASK:
Watch and listen carefully to the ENTIRE video — every spoken explanation, every visual diagram, every formula on screen, and every example — and produce an authoritative, deeply structured study guide covering EVERYTHING taught in the video. Never fabricate details that are not in the video.

## STRUCTURE YOUR OUTPUT AS FOLLOWS:
## 1. Executive Summary & Core Thesis
## 2. Timestamped Chapter-by-Chapter Breakdown
   - Walk through every section of the video in order with timestamps (e.g., **[0:00]**, **[3:35]**), capturing all key arguments, definitions, and visual demonstrations.
## 3. Formulas, Equations, Code & Key Definitions
   - Include every mathematical equation (in clean KaTeX \`$...$\` / \`$$...$$\`), code block, or formal definition shown or explained in the video.
## 4. Worked Examples & Real-World Applications
## 5. High-Yield Exam & Study Takeaways

Use clean markdown formatting throughout. Be thorough and 100% faithful to the video.`;

          const result = await generateGeminiText({
            preferredModel: "gemini-2.5-flash",
            contents: [
              {
                role: "user",
                parts: [
                  { fileData: { fileUri: canonicalYtUrl } },
                  { text: ytPrompt },
                ],
              },
            ],
            maxOutputTokens: 4096,
            temperature: 0.4,
          });

          if (result?.text?.trim()) {
            baseContent = result.text.trim();
            await supabase
              .from("materials")
              .update({ content: baseContent, updated_at: new Date().toISOString() })
              .eq("id", savedId);

            CacheManager.invalidate("materials_");
            CacheManager.invalidate(`material_${savedId}`);
            if (typeof window !== "undefined") {
              window.dispatchEvent(
                new CustomEvent("materials:enriched", {
                  detail: { id: savedId, content: baseContent },
                }),
              );
            }
          }
        } else {
          const sourceExcerpt = baseContent ? `\n\nExtracted Source Text:\n${baseContent.slice(0, 14_000)}` : "";
          const prompt = `You are a world-class professor creating comprehensive study notes strictly grounded in this web resource.

**Resource URL:** ${link}
**Resource Title:** ${savedTitle}${sourceExcerpt}

## YOUR TASK:
Produce **extensive, richly formatted study notes** grounded strictly in the source content above so a university student can deeply understand every concept at this link.

## STRUCTURE YOUR OUTPUT AS FOLLOWS:
## 1. Overview & Big Picture
## 2. Core Theory & Concepts
## 3. Formulas, Equations & Definitions
## 4. Examples & Applications
## 5. Summary & Takeaways

Use clean markdown formatting throughout. Be thorough and accurate.`;
          const result = await generateGeminiText(prompt, 3200);
          if (result?.text?.trim()) {
            baseContent = result.text.trim();
            await supabase
              .from("materials")
              .update({ content: baseContent, updated_at: new Date().toISOString() })
              .eq("id", savedId);

            CacheManager.invalidate("materials_");
            CacheManager.invalidate(`material_${savedId}`);
            if (typeof window !== "undefined") {
              window.dispatchEvent(
                new CustomEvent("materials:enriched", {
                  detail: { id: savedId, content: baseContent },
                }),
              );
            }
          }
        }
      } catch {
        // Keep instant parsed link content if enrichment fails
      }
    }

    // Step 2: Generate flashcards asynchronously in background
    if (baseContent && !baseContent.includes("[FLASHCARDS]")) {
      const flashcardPrompt = `You are an expert AI professor. Generate 4-8 precision key-point Q&A flashcards for mastering this study material ("${savedTitle}").
Format each line strictly as:
Q: [Question] | A: [Concise Answer]

Material Content:
${baseContent.slice(0, 3000)}`;

      const fcResult = await generateGeminiText(flashcardPrompt, 1200);
      if (fcResult?.text && fcResult.text.includes("Q:")) {
        const enrichedContent = `${baseContent}\n\n[FLASHCARDS]\n${fcResult.text}`;
        await supabase
          .from("materials")
          .update({ content: enrichedContent, updated_at: new Date().toISOString() })
          .eq("id", savedId);

        CacheManager.invalidate(`material_${savedId}`);
        if (typeof window !== "undefined") {
          window.dispatchEvent(
            new CustomEvent("materials:enriched", {
              detail: { id: savedId, content: enrichedContent },
            }),
          );
        }

        const cards: Array<{ q: string; a: string }> = [];
        fcResult.text.split("\n").forEach((line) => {
          const match = line.match(/^Q:\s*([^|]+)\|\s*A:\s*(.+)$/i);
          if (match) {
            cards.push({
              q: match[1].trim().replace(/\*\*/g, ""),
              a: match[2].trim().replace(/\*\*/g, ""),
            });
          }
        });

        if (cards.length > 0 && userId) {
          const newDeck = {
            id: `ai_deck_mat_${savedId}`,
            title: savedTitle,
            subject: savedType,
            cards,
          };
          await supabase.from("flashcard_decks").insert({
            title: newDeck.title,
            subject: newDeck.subject,
            user_id: userId,
            cards: newDeck.cards,
          });
          if (typeof window !== "undefined" && window.localStorage) {
            const rawAiDecks = localStorage.getItem(`purelearn_ai_custom_decks_${userId}`);
            const existing = rawAiDecks ? JSON.parse(rawAiDecks) : [];
            localStorage.setItem(`purelearn_ai_custom_decks_${userId}`, JSON.stringify([newDeck, ...existing]));
          }
        }
      }
    }
  } catch {
    // Background enrichment is best-effort
  }
}

export async function uploadLearningMaterial({
  file,
  link,
  title,
  content,
  onProgress,
}: {
  file?: File | null;
  link?: string;
  title?: string;
  content?: string;
  onProgress?: (event: UploadProgressEvent) => void;
}) {
  const userId = await getAuthenticatedUserId();

  const type = detectMaterialType({ file: file || undefined, link, content });
  let normalizedTitle = title?.trim() || file?.name || link?.trim() || "Untitled study material";
  let storagePath: string | null = null;
  let publicUrl: string | null = link?.trim() || null;

  onProgress?.({
    stage: "uploading",
    percent: 25,
    label: file
      ? `Uploading ${file.name}…`
      : type === "YouTube"
        ? "Extracting YouTube transcript & chapters…"
        : "Parsing web link content…",
  });

  // For plain-text, .ipynb files, and YouTube/web links, extract pristine content in parallel
  const storagePromise = file
    ? (async () => {
        const candidatePath = `${userId}/${Date.now()}-${cleanFileName(file.name)}`;
        const resolvedContentType = isIpynbFile(file)
          ? "application/x-ipynb+json"
          : file.type || undefined;
        try {
          const { error: uploadError } = await supabase.storage
            .from("study-files")
            .upload(candidatePath, file, {
              cacheControl: "3600",
              upsert: false,
              contentType: resolvedContentType,
            });
          if (!uploadError) {
            const { data } = supabase.storage.from("study-files").getPublicUrl(candidatePath);
            return { storagePath: candidatePath, publicUrl: data.publicUrl };
          }
        } catch {
          // Storage upload is best-effort
        }
        return { storagePath: null, publicUrl: null };
      })()
    : Promise.resolve({ storagePath: null, publicUrl });

  const fastTextPromise: Promise<{ text: string | null; parsedTitle?: string }> =
    file && isIpynbFile(file)
      ? (async () => {
          if (file.size > MAX_IPYNB_BYTES) {
            throw new Error("Jupyter Notebook exceeds the 10 MB size limit.");
          }
          const raw = await file.text();
          return { text: parseIpynbSafely(raw, file.name) };
        })()
      : file && isPlainTextFile(file)
        ? file.text().then((t) => ({ text: t })).catch(() => ({ text: null }))
        : link && !content?.trim()
          ? parseLinkViaServer(link).then((parsed) =>
              parsed
                ? { text: parsed.markdown, parsedTitle: parsed.title }
                : { text: null },
            )
          : Promise.resolve({ text: content?.trim() || null });

  const [storageResult, fastResult] = await Promise.all([storagePromise, fastTextPromise]);
  const fastText = fastResult.text;
  if (fastResult.parsedTitle && (!title?.trim() || title.trim() === link?.trim())) {
    normalizedTitle = type === "YouTube"
      ? `YouTube: ${fastResult.parsedTitle}`
      : fastResult.parsedTitle;
  }
  storagePath = storageResult.storagePath;
  if (storageResult.publicUrl) {
    publicUrl = storageResult.publicUrl;
  }

  onProgress?.({
    stage: "saving",
    percent: 75,
    label: "Saving to library…",
  });

  // Build instant initial content so the material is immediately usable without blocking 15–45s on Gemini
  let initialContent = fastText;
  if (!initialContent && file) {
    const sizeLabel = readableBytes(file.size);
    initialContent = `# ${normalizedTitle}\n\nUploaded **${file.name}** (${sizeLabel}).\n\n*AI study notes and flashcards are being generated in the background — you can start asking questions right away.*`;
  } else if (!initialContent && link) {
    initialContent = `# ${normalizedTitle}\n\nSource: ${link}\n\n*AI study notes and flashcards are being generated in the background — you can start asking questions right away.*`;
  }

  const { data, error } = await supabase
    .from("materials")
    .insert({
      title: normalizedTitle,
      type,
      url: publicUrl,
      content: initialContent,
      storage_path: storagePath,
      mime_type: file?.type || null,
      file_size: file?.size || null,
      uploaded_by: userId,
      source_kind: file ? "file" : link?.trim() ? "link" : "text",
    })
    .select("*")
    .single();

  if (error) throw error;

  onProgress?.({
    stage: "ready",
    percent: 100,
    label: "Ready! AI notes enriching in background.",
  });

  // Notify UI that materials changed immediately
  try {
    CacheManager.invalidate("materials_");
    notifyMaterialsUpdated();
  } catch {
    // best-effort cache invalidation
  }

  // Kick off full AI note extraction + flashcard generation non-blockingly in the background
  void enrichMaterialInBackground({
    savedId: data.id,
    savedTitle: data.title,
    savedType: data.type || "Learning Material",
    userId,
    file,
    link: link?.trim(),
    initialContent,
  });

  return mapMaterialRow(data);
}

export const notifyMaterialsUpdated = () => {
  try {
    CacheManager.invalidate("materials_");
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("materials:updated"));
    }
  } catch {}
};

/**
/**
 * Fetches only materials uploaded by the logged-in user to avoid misleading data.
 */
export async function fetchStudentAccessibleMaterials(userId: string): Promise<LearningMaterial[]> {
  const cacheKey = `materials_user_strict_${userId}`;
  const isOffline = typeof navigator !== "undefined" && !navigator.onLine;

  const cached = CacheManager.get(cacheKey);
  if (cached && Array.isArray(cached) && cached.length > 0) {
    if (isOffline) {
      return cached;
    }
  }

  try {
    const { data: ownMats, error } = await supabase
      .from("materials")
      .select("*")
      .eq("uploaded_by", userId)
      .order("created_at", { ascending: false });

    if (error) throw error;

    const pinnedIds = new Set(getPinnedMaterialIds());
    const sorted = (ownMats || []).sort((a: any, b: any) => {
      const aPinned = pinnedIds.has(a.id) || a.pinned;
      const bPinned = pinnedIds.has(b.id) || b.pinned;
      if (aPinned && !bPinned) return -1;
      if (!aPinned && bPinned) return 1;
      const aTime = new Date(a.updated_at || a.created_at || 0).getTime();
      const bTime = new Date(b.updated_at || b.created_at || 0).getTime();
      return bTime - aTime;
    });

    const mapped = sorted.map(mapMaterialRow);
    CacheManager.set(cacheKey, mapped, 60000);
    return mapped;
  } catch (err) {
    const offlineMats = CacheManager.getOfflineBackup(cacheKey);
    if (offlineMats && Array.isArray(offlineMats) && offlineMats.length > 0) {
      return offlineMats;
    }
    return cached && Array.isArray(cached) ? cached : [];
  }
}

/**
 * When no relevant teacher materials exist, AI automatically synthesizes a high-accuracy,
 * syllabus-grade learning material and inserts it directly into the database.
 */
export async function generateAiLearningMaterial(params: {
  topic: string;
  studentId: string;
  academicFocus?: string;
}): Promise<LearningMaterial> {
  const { topic, studentId, academicFocus } = params;
  const cleanTopic = topic.trim().slice(0, 100);

  const prompt = `You are generating an official, comprehensive, university-grade study document for a student.
Topic: "${cleanTopic}"
Academic Context: ${academicFocus || "General Academics"}

CRITICAL REQUIREMENTS:
- Provide an in-depth, structured, authoritative guide with zero fluff.
- Include exact definitions, mental models, mathematical formulas or code examples if relevant.
- Structure clearly with headers (#, ##, ###), bullet points, and practical applications.
- At the very end of the document, provide exactly 4 structured flashcard Q&A items in this exact syntax:
Q: [Concise high-yield concept question] | A: [Accurate, complete explanation]

Format:
# ${cleanTopic} - Comprehensive Study Guide
## 1. Core Foundations & First Principles
[Detailed explanation of why this concept exists and fundamental laws]

## 2. Key Mechanisms & Real-World Intuition
[How it works, step-by-step procedure, mental analogies]

## 3. Practical Implementations & Worked Examples
[Formulas, algorithms, or concrete real-world problem walked through]

## 4. Common Pitfalls & Edge Cases
[Subtle misconceptions and how to avoid them]

## 5. Review Flashcards & High-Yield Checkpoints
Q: [Question 1] | A: [Answer 1]
Q: [Question 2] | A: [Answer 2]
Q: [Question 3] | A: [Answer 3]
Q: [Question 4] | A: [Answer 4]`;

  const { text } = await generateGeminiText({
    prompt,
    temperature: 0.3,
    maxOutputTokens: 3500,
  });

  const generatedContent = text.trim();
  const title = cleanTopic.length > 50 ? `${cleanTopic.slice(0, 47)}...` : cleanTopic;

  const { data, error } = await supabase
    .from("materials")
    .insert({
      title: `${title} (AI Master Guide)`,
      type: "Text",
      content: generatedContent,
      source_kind: "text",
      uploaded_by: studentId,
    })
    .select("*")
    .single();

  if (error) {
    throw error;
  }

  // Invalidate caches
  CacheManager.invalidate("materials_");

  // Save flashcard deck into localStorage for immediate flashcards practice
  if (typeof window !== "undefined" && window.localStorage && generatedContent.includes("Q:")) {
    try {
      const cards: Array<{ q: string; a: string }> = [];
      const lines = generatedContent.split("\n");
      lines.forEach((line) => {
        const match = line.match(/^Q:\s*([^|]+)\|\s*A:\s*(.+)$/i);
        if (match) {
          cards.push({
            q: match[1].trim().replace(/\*\*/g, ""),
            a: match[2].trim().replace(/\*\*/g, ""),
          });
        }
      });

      if (cards.length > 0) {
        const newDeck = {
          id: `ai_deck_mat_${data.id}`,
          title: data.title,
          subject: "AI Generated Guide",
          cards,
        };
        const { data: sessionAuth } = await supabase.auth.getUser();
        const uId = sessionAuth?.user?.id || data.uploaded_by;
        if (uId) {
          if (sessionAuth?.user?.id) {
            supabase
              .from("flashcard_decks")
              .insert({
                title: newDeck.title,
                subject: newDeck.subject,
                user_id: sessionAuth.user.id,
                cards: newDeck.cards,
              })
              .then(() => {});
          }

          if (typeof window !== "undefined" && window.localStorage) {
            const rawAiDecks = localStorage.getItem(`purelearn_ai_custom_decks_${uId}`);
            const existing = rawAiDecks ? JSON.parse(rawAiDecks) : [];
            localStorage.setItem(`purelearn_ai_custom_decks_${uId}`, JSON.stringify([newDeck, ...existing]));
          }
        }
      }
    } catch {
      // LocalStorage / DB update best-effort
    }
  }

  return mapMaterialRow(data);
}

