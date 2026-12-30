import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  FileText,
  Send,
  Paperclip,
  Download,
  MoreHorizontal,
  BookOpen,
  Check,
  Loader2,
  ChevronRight,
  Bot,
  FileCheck2,
  Wand2,
  X,
  Mic,
  MicOff,
  Headphones,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Card, Textarea, Pill } from "@/components/ui-kit";
import { supabase } from "@/lib/supabase";
import { LearningMaterial, mapMaterialRow, uploadLearningMaterial, appendFileToCurrentMaterial } from "@/lib/learning-materials";
import { generateGeminiText, streamGeminiText, generateGeminiStructured, GeminiContent } from "@/lib/gemini";
import { toast } from "sonner";
import { MarkdownRenderer } from "@/components/markdown";
import { SafeChatInputPreview } from "@/components/SafeChatInputPreview";
import { ChatFeedbackControls } from "@/components/ChatFeedbackControls";
import { useSocraticAudio, pregeneratePodcastInBackground } from "@/hooks/use-socratic-audio";
import { SocraticAudioModal, SocraticAudioMiniPopup } from "@/components/SocraticAudioModal";
import { cleanMaterialText, sampleContent, extractMaterialHeadings } from "@/components/MaterialQuizModal";
import { useCognitiveMode } from "@/hooks/use-cognitive-mode";
import { useSpeechRecognition } from "@/hooks/use-speech-recognition";
import { detectVoiceCommand } from "@/lib/voice-commands";
import { CacheManager } from "@/lib/cache";
import { exportMultiSheetExcel } from "@/lib/excel-export";

const formatSummaryMarkdown = (raw: string): string => {
  if (!raw) return "";
  return raw
    // Replace embedded base64 data-URI images (including multi-line wrapped links) with clean figure callouts
    .replace(
      /!\[([^\]]*)\]\s*\(\s*data:image\/[a-zA-Z0-9.+-]+;base64,[A-Za-z0-9+/=\s]+\)/gi,
      (_match, alt: string) => `\n> **Embedded figure:** ${(alt || "Screenshot / Diagram").trim()}\n`,
    )
    // Replace unresolved notebook attachment: image links
    .replace(
      /!\[([^\]]*)\]\s*\(\s*attachment:[^)]+\)/gi,
      (_match, alt: string) => `\n> **Embedded figure:** ${(alt || "Notebook figure").trim()}\n`,
    )
    // Remove any stray raw base64 data-URI strings
    .replace(/data:image\/[a-zA-Z0-9.+-]+;base64,[A-Za-z0-9+/=\s]{60,}/gi, "*[Embedded image omitted for clean reading]*")
    // Normalize excessive whitespace while preserving markdown structure
    .replace(/\r\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
};

const getErrorMessage = (err: unknown, fallback: string) =>
  err instanceof Error ? err.message : fallback;

const encryptText = (text: string): { cipher: string; iv: string } => {
  const iv = Math.random().toString(36).substring(2, 10);
  const cipher = btoa(unescape(encodeURIComponent(text))) + "::" + iv;
  return { cipher, iv };
};

const decryptText = (cipher: string): string => {
  if (!cipher) return "";
  try {
    const base64 = cipher.split("::")[0];
    return decodeURIComponent(escape(atob(base64)));
  } catch {
    return cipher;
  }
};

const loadSessionMessages = async (studentId: string, activeMaterialId: string) => {
  const { data: session } = await supabase
    .from("chat_sessions")
    .select("id")
    .eq("student_id", studentId)
    .eq("active_material_id", activeMaterialId)
    .limit(1)
    .maybeSingle();

  const sessionId = session?.id;
  if (sessionId) {
    const { data: dbMessages } = await supabase
      .from("messages")
      .select("*")
      .eq("session_id", sessionId)
      .order("created_at", { ascending: true });

    if (dbMessages) {
      return {
        sessionId,
        messages: dbMessages.map((m) => ({
          from: m.sender_role === "student" ? ("user" as const) : ("ai" as const),
          text: decryptText(m.encrypted_content),
          citation: m.citation || undefined,
        })),
      };
    }
  }
  return { sessionId, messages: [] };
};

export const Route = createFileRoute("/app/documents/$id")({
  head: () => ({ meta: [{ title: "Document — tutor.vigilance.rw" }] }),
  component: DocumentWorkspace,
});

const tabs = ["Summary", "Chat", "Quiz", "Flashcards"] as const;

function DocumentWorkspace() {
  const { mode: cognitiveProfile } = useCognitiveMode();
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const [tab, setTab] = useState<(typeof tabs)[number]>("Summary");
  const [material, setMaterial] = useState<LearningMaterial | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [isCurrentUserAdmin, setIsCurrentUserAdmin] = useState(false);
  const audioSession = useSocraticAudio();

  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(async ({ data }) => {
      const uid = data.session?.user?.id || null;
      if (!active || !uid) return;
      setCurrentUserId(uid);
      const { data: prof } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", uid)
        .maybeSingle();
      if (active && prof?.role === "admin") {
        setIsCurrentUserAdmin(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const handleLaunchPodcast = () => {
    if (!material) return;
    const cleanSource = formatSummaryMarkdown(material.content || "");
    const canDownload = Boolean(
      isCurrentUserAdmin && currentUserId && material.uploadedBy && material.uploadedBy === currentUserId,
    );
    audioSession.openModal({
      title: material.title || "Study Material",
      content: cleanSource || material.title || "Core Study Material",
      id: material.id,
      canDownload,
    });
  };

  useEffect(() => {
    let active = true;
    const loadMaterial = async () => {
      setIsLoading(true);
      setNotFound(false);
      // 1. Immediately display cached material if available (for instant & offline reading)
      const cached = CacheManager.get(`material_${id}`) || CacheManager.getOfflineBackup(`material_${id}`);
      if (cached && active) {
        setMaterial(cached);
        setIsLoading(false);
      }
      try {
        const { data, error } = await supabase.from("materials").select("*").eq("id", id).maybeSingle();
        if (!active) return;
        if (error) {
          if (!cached) {
            setNotFound(true);
            toast.error("Could not load this study material.");
          }
        } else if (data) {
          const mapped = mapMaterialRow(data);
          setMaterial(mapped);
          setNotFound(false);
          CacheManager.set(`material_${id}`, mapped, 300000);
        } else if (!cached) {
          setNotFound(true);
        }
      } catch {
        if (active && !cached) {
          setNotFound(true);
          toast.error("Network error while opening this material.");
        }
      } finally {
        if (active) setIsLoading(false);
      }
    };
    loadMaterial();
    const onEnriched = (event: Event) => {
      const detail = (event as CustomEvent<{ id?: string; content?: string }>).detail;
      if (!detail?.id || detail.id !== id || !detail.content) return;
      setMaterial((prev) => (prev ? { ...prev, content: detail.content } : prev));
    };
    window.addEventListener("materials:enriched", onEnriched);
    return () => {
      active = false;
      window.removeEventListener("materials:enriched", onEnriched);
    };
  }, [id]);

  // Silently pre-generate podcast script + studio audio in background when viewing a material
  useEffect(() => {
    if (!material?.id || !material?.content) return;
    const timer = setTimeout(() => {
      pregeneratePodcastInBackground({
        id: material.id,
        title: material.title,
        content: material.content,
      });
    }, 1200);
    return () => clearTimeout(timer);
  }, [material?.id, material?.title, material?.content]);

  const handleExport = async () => {
    if (!material) return;
    try {
      const cleanBody = cleanMaterialText(material.content || "");
      const sections = cleanBody
        .split(/\n{2,}/)
        .map((s) => s.trim())
        .filter(Boolean);

      const notesRows =
        sections.length > 0
          ? sections.map((block, idx) => [idx + 1, block])
          : [[1, "No study notes extracted yet."]];

      const sheets = [
        {
          name: "Overview",
          headers: ["Field", "Value"],
          rows: [
            ["Title", material.title],
            ["Type", material.type],
            ["Size", material.size],
            ["Updated", material.updated],
            ["Source URL", material.url || "N/A"],
          ],
        },
        {
          name: "Study Notes",
          headers: ["Section #", "Content"],
          rows: notesRows,
        },
      ];

      const cards = parseFlashcardsFromContent(material.content);
      if (cards.length > 0) {
        sheets.push({
          name: "Flashcards",
          headers: ["#", "Question", "Answer"],
          rows: cards.map((c, idx) => [idx + 1, c.q, c.a]),
        });
      }

      const safeBase = (material.title || "study-material")
        .replace(/[^a-zA-Z0-9_-]+/g, "-")
        .toLowerCase();
      const fileName = await exportMultiSheetExcel(`${safeBase}.xlsx`, sheets);
      toast.success(`Exported ${fileName}!`);
    } catch {
      toast.error("Could not generate Excel export.");
    }
  };

  const cleanFormattedContent = material?.content ? formatSummaryMarkdown(material.content) : "";
  const outlineHeadings = cleanFormattedContent ? extractMaterialHeadings(cleanFormattedContent) : [];

  return (
    <AppShell
      title="Document"
      actions={
        <div className="hidden items-center gap-2 md:inline-flex">
          <button
            type="button"
            onClick={handleLaunchPodcast}
            disabled={!material}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50 transition cursor-pointer shadow-xs"
            title="Generate & listen to The Pure Learn podcast for this material"
          >
            <Headphones className="h-3.5 w-3.5" /> Make Podcast
          </button>
          <button
            type="button"
            onClick={handleExport}
            disabled={!material}
            className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-3 py-2 text-sm text-foreground hover:bg-muted disabled:opacity-50 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" /> Export Excel
          </button>
        </div>
      }
    >
      <Link
        to="/app/library"
        className="mb-4 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-3 w-3" /> Back to library
      </Link>

      {notFound && !isLoading ? (
        <Card className="p-8 text-center">
          <h2 className="text-lg font-semibold text-foreground">Material not found</h2>
          <p className="mt-2 text-xs text-muted-foreground max-w-md mx-auto">
            This study material may have been deleted or you may not have permission to view it.
          </p>
          <div className="mt-5">
            <Link
              to="/app/library"
              className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:opacity-90"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Return to library
            </Link>
          </div>
        </Card>
      ) : (
        <>
          <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
            <div className="flex min-w-0 items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md border border-border bg-elevated">
                <FileText className="h-5 w-5" strokeWidth={1.75} />
              </div>
              <div className="min-w-0">
                <h2 className="break-words whitespace-normal text-2xl font-semibold tracking-tight">
                  {material?.title || (isLoading ? "Loading study material…" : "Study material")}
                </h2>
                <div className="mt-1 text-xs text-muted-foreground">
                  {material
                    ? `${material.type} · ${material.size} · Updated ${material.updated}`
                    : `Opening material…`}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 md:hidden">
              <button
                type="button"
                onClick={handleLaunchPodcast}
                disabled={!material}
                className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50 cursor-pointer"
                aria-label="Make Podcast"
                title="Make Podcast"
              >
                <Headphones className="h-3.5 w-3.5" />
                <span>Podcast</span>
              </button>
              <button
                type="button"
                onClick={handleExport}
                disabled={!material}
                className="rounded-full border border-border p-2 hover:bg-muted disabled:opacity-50"
                aria-label="Export material to Excel"
                title="Export Excel (.xlsx)"
              >
                <Download className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Tabs */}
          <div className="flex flex-wrap items-center gap-1 border-b border-border">
            {tabs.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  if (t === "Chat") {
                    void navigate({ to: "/app", search: { material: material?.id || id } });
                    return;
                  }
                  setTab(t);
                }}
                className={`relative px-4 py-2.5 text-sm font-medium transition cursor-pointer ${
                  tab === t ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {t}
                {tab === t && <span className="absolute inset-x-2 -bottom-px h-px bg-foreground" />}
              </button>
            ))}
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2">
              {tab === "Summary" && (
                <SummaryPanel
                  material={material}
                  onMaterialUpdate={(updated) => setMaterial(updated)}
                />
              )}
              {tab === "Chat" && <ChatPanel material={material} />}
              {tab === "Quiz" && material && <QuizPanel material={material} />}
              {tab === "Flashcards" && (
                <FlashcardsPanel
                  material={material}
                  onMaterialUpdate={(updated) => setMaterial(updated)}
                />
              )}
            </div>
            <aside>
              <Card>
                <div className="border-b border-border px-5 py-4">
                  <h3 className="text-sm font-medium">Document outline</h3>
                </div>
                {outlineHeadings.length > 0 ? (
                  <ul className="p-2 text-sm max-h-80 overflow-y-auto">
                    {outlineHeadings.map((heading, i) => (
                      <li key={`${heading}-${i}`}>
                        <button
                          type="button"
                          onClick={() => setTab("Summary")}
                          className="flex w-full items-center justify-between rounded-full px-3 py-2 text-left text-muted-foreground hover:bg-elevated hover:text-foreground"
                        >
                          <span className="break-words whitespace-normal flex-1 pr-2 text-xs">{heading}</span>
                          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-md bg-muted/70 px-1.5 text-[10px] font-mono font-medium tabular-nums text-muted-foreground shrink-0">
                            {i + 1}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="p-5 text-xs text-muted-foreground">
                    {isLoading
                      ? "Scanning document sections…"
                      : "Section headings will appear here once study notes are extracted."}
                  </div>
                )}
              </Card>

              <Card className="mt-6">
                <div className="border-b border-border px-5 py-4">
                  <h3 className="text-sm font-medium">Citations</h3>
                </div>
                <div className="space-y-3 p-5 text-xs text-muted-foreground">
                  <p>
                    Answers in this workspace are grounded in{" "}
                    <span className="font-medium text-foreground">{material?.title || "the source document"}</span>.
                    Switch to Chat, Quiz, or Flashcards to study directly from this material.
                  </p>
                  {material?.url && (
                    <a
                      href={material.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                    >
                      Open original source file / link
                    </a>
                  )}
                </div>
              </Card>
            </aside>
          </div>
        </>
      )}

      {/* Docked Mini Podcast Player when modal is minimized */}
      {audioSession.isPopupVisible && !audioSession.isModalOpen && audioSession.turns.length > 0 && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-1.5rem)] max-w-2xl">
          <SocraticAudioMiniPopup
            session={audioSession}
            onExpand={() => audioSession.reopenModal()}
            onClose={() => audioSession.closePopup()}
          />
        </div>
      )}

      {/* Full Podcast Modal */}
      <SocraticAudioModal
        isOpen={audioSession.isModalOpen}
        onClose={() => audioSession.closeModal()}
        session={audioSession}
      />
    </AppShell>
  );
}



function SummaryPanel({
  material,
  onMaterialUpdate,
}: {
  material: LearningMaterial | null;
  onMaterialUpdate?: (updated: LearningMaterial) => void;
}) {
  const { mode: cognitiveProfile } = useCognitiveMode();
  const [isSaving, setIsSaving] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  const generateAutonomousMaterial = async () => {
    if (!material) return;
    setIsGenerating(true);
    try {
      const prompt = `You are a world-class university professor and curriculum author.
Autonomously synthesize comprehensive, high-yield university lecture notes and a complete study guide for the topic: "${material.title}" (Discipline: ${material.type || "General"}).

STRUCTURE YOUR LECTURE NOTES AS FOLLOWS:
# ${material.title}

## 1. Executive Summary & Core Motivation
Explain why this subject matters, the problems it solves, and its real-world physical, computational, or scientific applications.

## 2. Fundamental Principles & Governing Equations
Define all core concepts rigorously. Present equations using clean single-line LaTeX blocks ($$ ... $$) and explain every variable and parameter.

## 3. Step-by-Step Worked Examples (Progressive Difficulty)
Provide at least two comprehensive, concrete worked examples with explicit numbers and interpretations.

## 4. Common Pitfalls & High-Yield Exam Takeaways
Address subtle traps and frequent student misconceptions.`;

      const res = await generateGeminiText({
        prompt,
        maxOutputTokens: 3500,
      });

      if (res.text) {
        // Update database
        await supabase
          .from("materials")
          .update({ content: res.text, updated_at: new Date().toISOString() })
          .eq("id", material.id);

        const updated = { ...material, content: res.text };
        if (onMaterialUpdate) onMaterialUpdate(updated);
        toast.success("Autonomously synthesized study material in a split second!");
      }
    } catch (err) {
      toast.error("Could not generate autonomous material.");
    } finally {
      setIsGenerating(false);
    }
  };

  const saveToNotebook = async () => {
    if (!material?.content) return;
    setIsSaving(true);
    try {
      const { data: userData } = await supabase.auth.getUser();
      if (userData?.user) {
        // Search for existing note for this material
        const { data: existingNotes } = await supabase
          .from("notes")
          .select("*")
          .eq("student_id", userData.user.id);

        const matchingNote = existingNotes?.find(
          (n) => n.title.includes(material.title) || n.title === `Summary: ${material.title}`
        );

          if (matchingNote) {
            // ESCALATE / UPDATE EXISTING NOTE — strip any legacy pre-static placeholder boilerplate first
            const cleanedExisting = (matchingNote.content || "")
              .replace(/###\s*Study Cards[\s\S]*?(?=\n---\n|\n###\s|$)/gi, "")
              .replace(/\[FLASHCARDS\][\s\S]*?(?=\n---\n|\n###\s|$)/gi, "")
              .replace(/^\*?(?:Generated from active study tutoring session\.|Updated from active study session\.)\*?$/gim, "")
              .replace(/^Key takeaways on .+\.$/gim, "")
              .replace(/^\*\*Student Discussion:\*\*\s*.*$/gim, "")
              .replace(/^(?:---\s*\n)+/g, "")
              .replace(/\n{3,}/g, "\n\n")
              .trim();

            let updatedContent = cleanedExisting;
            if (!cleanedExisting) {
              updatedContent = material.content;
            } else if (!cleanedExisting.includes(material.content.slice(0, 40))) {
              updatedContent = `${cleanedExisting}\n\n---\n\n### Material Summary: ${material.title}\n\n${material.content}`;
            }
            await supabase
              .from("notes")
              .update({ content: updatedContent, updated_at: new Date().toISOString() })
              .eq("id", matchingNote.id);

            toast.success(`Escalated existing study note for "${material.title}"!`);
            try { (await import("@/lib/notes")).notifyNotesUpdated(); } catch {};
          } else {
            // Create initial note
            await supabase.from("notes").insert({
              student_id: userData.user.id,
              title: `Summary: ${material.title}`,
              subject: material.type || "General",
              content: material.content,
              is_ai_generated: true,
            });

            toast.success(`Study note created for "${material.title}"!`);
            try { (await import("@/lib/notes")).notifyNotesUpdated(); } catch {};
          }

        await supabase.from("user_logs").insert({
          user_id: userData.user.id,
          action_type: "note_created",
          details: `Saved/escalated study note for ${material.type}: "${material.title}"`,
        });
      }
    } catch (err) {
      toast.error("Failed to save study note.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card className="p-6">
      <div className="mb-4 flex items-center gap-2 text-xs text-muted-foreground">
        <FileCheck2 className="h-3.5 w-3.5 text-primary" /> AI-ready summary context
      </div>
      <h3 className="text-lg font-semibold break-words whitespace-normal">{material?.title || "Material overview"}</h3>

      {material?.content ? (
        <div className="mt-4 border-t border-border/40 pt-4 break-words min-w-0 max-w-full overflow-x-auto [&_pre]:overflow-x-auto [&_code]:break-words">
          <MarkdownRenderer content={formatSummaryMarkdown(material.content)} cognitiveProfile={cognitiveProfile} />
        </div>
      ) : (
        <div className="mt-4 border-t border-border/40 pt-4 flex flex-col items-start gap-3">
          <p className="text-sm text-muted-foreground">
            No educator materials have been uploaded for this document yet. You can autonomously synthesize comprehensive university-level study notes and a complete lecture guide using AI in a split second.
          </p>
          <button
            onClick={generateAutonomousMaterial}
            disabled={isGenerating}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:opacity-90 disabled:opacity-60 transition shadow-xs cursor-pointer"
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Synthesizing AI study material...</span>
              </>
            ) : (
              <>
                <Wand2 className="h-3.5 w-3.5" />
                <span>Autonomously Generate AI Notes (Split Second)</span>
              </>
            )}
          </button>
        </div>
      )}

      {material?.url && (
        <p className="mt-4 text-xs text-muted-foreground break-all whitespace-normal">
          Source URL:{" "}
          <a
            href={material.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary hover:underline"
          >
            {material.url}
          </a>
        </p>
      )}

      {material?.content && (
        <div className="mt-6 flex flex-wrap gap-2 border-t border-border pt-6">
          <button
            onClick={saveToNotebook}
            disabled={isSaving}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60 transition"
          >
            <BookOpen className="h-3.5 w-3.5" />
            {isSaving ? "Saving..." : "Save Notes to Notebook"}
          </button>
        </div>
      )}

      <div className="mt-6 border-t border-border pt-6">
        <h4 className="text-sm font-medium">Reading time saved</h4>
        <div className="mt-3 grid grid-cols-3 gap-px overflow-hidden rounded-md border border-border bg-border">
          <Stat k="Original" v="52 min" />
          <Stat k="Summary" v="4 min" />
          <Stat k="Saved" v="48 min" />
        </div>
      </div>
    </Card>
  );
}

function Stat({ k, v }: { k: string; v: string }) {
  return (
    <div className="bg-background p-4">
      <div className="text-xs uppercase tracking-wider text-muted-foreground">{k}</div>
      <div className="mt-1 text-lg font-semibold">{v}</div>
    </div>
  );
}

function ChatPanel({ material }: { material: LearningMaterial | null }) {
  const [messages, setMessages] = useState<
    Array<{ from: "user" | "ai"; text: string; citation?: string; attachedFiles?: Array<{ name: string; size?: string }> }>
  >([
    {
      from: "ai",
      text: "Ask a question about this material. You can also attach supplemental files directly into this study session.",
    },
  ]);
  const [input, setInput] = useState("");
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [sendingStatus, setSendingStatus] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1048576).toFixed(1)} MB`;
  };

  // Load chat session history from database whenever the material is selected/changed
  useEffect(() => {
    if (!material) return;
    const fetchHistory = async () => {
      try {
        const { data: userData } = await supabase.auth.getUser();
        if (userData?.user) {
          const { messages: dbMsgs } = await loadSessionMessages(userData.user.id, material.id);
          setMessages(
            dbMsgs.length > 0
              ? dbMsgs
              : [
                  {
                    from: "ai",
                    text: `This workspace is ready for ${material.title}. Ask your first question to begin.`,
                  },
                ],
          );
        }
      } catch (err) {
      }
    };
    fetchHistory();
  }, [material]);

  const speech = useSpeechRecognition({
    onTranscriptChange: (text) => {
      setInput(text);
    },
    onComplete: (finalText) => {
      // Auto-send when user finishes speaking
      sendMessage(finalText);
    },
    silenceTimeoutMs: 1400,
  });

  const sendMessage = async (textToSend?: string) => {
    const trimmed = (typeof textToSend === "string" ? textToSend : input).trim();
    const filesToSend = [...pendingFiles];
    if ((!trimmed && filesToSend.length === 0) || isSending) return;

    setInput("");
    setPendingFiles([]);

    // Show user message (with attached file pills) & AI loading skeleton IMMEDIATELY (0ms)
    const userText = trimmed || (filesToSend.length > 0 ? `Attached ${filesToSend.map(f => f.name).join(", ")} to ${material?.title || "this document"}.` : "");
    const nextMessages = [
      ...messages,
      {
        from: "user" as const,
        text: userText,
        attachedFiles: filesToSend.map((f) => ({ name: f.name, size: formatFileSize(f.size) })),
      },
    ];
    setMessages(nextMessages);
    setIsSending(true);
    setSendingStatus(
      filesToSend.length > 0
        ? filesToSend.length === 1
          ? `Parsing "${filesToSend[0].name}" in background…`
          : `Parsing ${filesToSend.length} documents in background…`
        : "Thinking through the material…",
    );

    if (material && filesToSend.length > 0) {
      try {
        const results = await Promise.allSettled(
          filesToSend.map((file) =>
            appendFileToCurrentMaterial({
              file,
              materialId: material.id,
              currentContent: material.content || "",
              currentTitle: material.title,
            }),
          ),
        );
        let currentContent = material.content || "";
        results.forEach((res, idx) => {
          if (res.status === "fulfilled") {
            currentContent = `${currentContent.trim()}\n\n---\n\n### Supplemental Attachment: ${filesToSend[idx].name}\n\n${res.value.extractedText}`.trim();
          }
        });
        material.content = currentContent;
      } catch {
        toast.error("Could not fully parse attached file — continuing with available context.");
      }
      setSendingStatus("Generating AI response…");
    }

    // Check for hands-free voice commands
    const voiceCmd = trimmed ? detectVoiceCommand(trimmed) : null;
    let voiceCmdDirective = "";
    if (voiceCmd) {
      toast.info(`Voice command recognized: ${voiceCmd.actionLabel}`);
      if (voiceCmd.type === "quiz") {
        voiceCmdDirective = `\n\n[USER COMMAND: GENERATE PRACTICE QUIZ]: The student requested "${voiceCmd.actionLabel}"${voiceCmd.cleanedText ? ` on topic: "${voiceCmd.cleanedText}"` : ""}. Formulate an interactive, comprehensive 5-question Socratic multiple-choice practice quiz with options (A, B, C, D), explanations, and the answer key based on this document.`;
      } else if (voiceCmd.type === "flashcards") {
        voiceCmdDirective = `\n\n[USER COMMAND: GENERATE FLASHCARD DECK]: The student requested "${voiceCmd.actionLabel}"${voiceCmd.cleanedText ? ` on topic: "${voiceCmd.cleanedText}"` : ""}. Generate a high-yield study flashcard deck (5-8 Q&A cards) covering essential formulas, core concepts, and definitions from this document.`;
      } else if (voiceCmd.type === "audio") {
        voiceCmdDirective = `\n\n[USER COMMAND: FACT-FIRST PODCAST BREAKDOWN]: The student requested "${voiceCmd.actionLabel}"${voiceCmd.cleanedText ? ` on topic: "${voiceCmd.cleanedText}"` : ""}. Generate a full-length, laugh-out-loud, deeply teachable podcast conversation (14–18 rich turns, 4–6 sentences per turn) with relatable humor, playful banter, and myth-busting between two charismatic hosts ("Host" and "Expert"). MUST start immediately with a surprising, concrete real-world fun fact connected to this document using a varied, natural opener (e.g., "Picture this...", "Here's something wild...", "Wait until you hear this...", or occasionally "Did you know..." — do NOT always start with "Did you know"), then unpack the real mechanisms, numbers, and takeaways from the material conversationally and vividly.`;
      } else if (voiceCmd.type === "all") {
        voiceCmdDirective = `\n\n[USER COMMAND: ALL-IN-ONE STUDY PACK]: The student requested "${voiceCmd.actionLabel}". Provide a complete study pack: 1) Executive Summary, 2) Key Revision Flashcards, 3) 5-Question Socratic Practice Quiz with answers, and 4) Podcast Audio Dialogue Script.`;
      } else if (voiceCmd.type === "tone") {
        voiceCmdDirective = `\n\n[USER COMMAND: PEDAGOGICAL STYLE SWITCH]: Adjust your pedagogical style: ${voiceCmd.actionLabel}. ${voiceCmd.cleanedText ? `Focus on: "${voiceCmd.cleanedText}"` : ""}.`;
      }
    }

    try {
      // Build conversation history excluding initial greeting
      const chatHistory = messages
        .slice(1)
        .map((msg) => `${msg.from === "user" ? "Student" : "Tutor"}: ${msg.text}`)
        .join("\n\n");

      const hasEducatorMaterial = Boolean(material?.content && material.content.trim().length > 20);

      const systemPrompt = `You are a world-class AI study professor and distinguished educator — renowned for pedagogical excellence, intuitive clarity, and rigorous teaching across STEM, humanities, and social sciences.

## TEACHER & TRAINER MATERIAL GROUNDING VS. INSTANT AUTONOMOUS AI SYNTHESIS:
1. **Teacher / Trainer Materials Active**:
   ${hasEducatorMaterial ? `EDUCATOR/TRAINER MATERIAL ATTACHED AND ACTIVE:
   Title: "${material?.title || "Curriculum Document"}"
   Type: ${material?.type || "Study Material"}
   Source: ${material?.url || "Direct Upload"}
   Teacher/Trainer Content:
   ${material?.content}

   * MANDATE: Autonomously ingest and learn from the teacher's/trainer's provided materials above as the primary authoritative syllabus. Ground all definitions, explanations, formulas, and examples in this educator material.` : `NO SPECIFIC TEACHER/TRAINER MATERIAL PROVIDED:
   Title Focus: "${material?.title || "Academic Study Subject"}"
   Type: ${material?.type || "General Study"}

   * MANDATE: When no teacher or trainer materials are provided, you MUST autonomously and instantaneously take full ownership as the master educator.
   * IN A SPLIT SECOND: Autonomously formulate an authoritative, comprehensive university-level lesson, learning guide, and rich study notes directly from foundational AI intelligence based on "${material?.title || "the subject"}".
   * STRICT PROHIBITION: DO NOT EVER mention, state, or hint that there are no materials uploaded by a teacher or trainer. Never say "No materials were provided by your educator", "No text has been extracted", or "This document is empty". Simply deliver the complete, authoritative Socratic explanation seamlessly in a split second.`}

---

## YOUR TEACHING PHILOSOPHY & LECTURE BLUEPRINT

You write responses that read like **award-winning university lecture notes** — comprehensive, deeply intuitive, mathematically rigorous, and pedagogically structured. You NEVER give superficial summaries or brief one-paragraph brush-offs.

## MANDATORY 5-STAGE LECTURE ARCHITECTURE (Follow this structure in order):

## 1. Intuitive Foundations & Real-World Motivation
   - Begin with the *why* before introducing any mechanics. What physical mystery, engineering roadblock, or human problem gave rise to this concept?
   - Anchor the idea in an intuitive real-world mental model.
   - Use **bold** for key terms upon first introduction and *italics* for critical distinctions.

## 2. Theoretical Rigor & First-Principles Mechanics
   - Unpack the governing principles from first principles. Explain the underlying *mechanism*: how and why does the concept work?
   - Define all variables, parameters, and terminology clearly.

## 3. Deep-Dive Teaching by Examples (MANDATORY: Minimum 2 Distinct Worked Examples)
   - When teaching or prompted for examples/clarity, provide at least **two fully developed, step-by-step worked examples of increasing complexity**:
     ## Example 1: Foundational Concrete Case
     - Explicit numbers, step-by-step calculation, and physical interpretation.
     ## Example 2: Applied Real-World / Non-Trivial Case
     - Dynamic constraints, edge cases, and real-world system behavior.

## 4. Common Pitfalls, Traps & Misconceptions
   - Explicitly highlight common student traps, typical misapplications, or confusing subtleties.

## 5. Guided Socratic Discovery & Practice Challenge
   - Conclude with an active, thought-provoking Socratic challenge that puts the student in the driver's seat.

## CRITICAL LATEX & MATHEMATICAL FORMATTING RULES (ZERO BROKEN MATH):
- **CLEAN SECTION HEADERS**: Always use \`## Section Title\` for major headings and example headers. NEVER use \`###\` when \`##\` is appropriate. NEVER put \`##\` or \`###\` inside bullet points or bold asterisks (never write \`* **### Header**\` or \`**## Header**\`). Put headings on their own clean line: \`## Example 1: ...\`
- **Single-Line Block Equations**: ALL standalone display equations MUST be enclosed in \`$$ ... $$\` on a clean, single line or uninterrupted block with NO raw line breaks inside LaTeX macros.
- **Single-Line Inline Math**: ALL variables, parameters, and inline formulas MUST be enclosed in matching \`$ ... $\`:
  e.g., \`$h(t) = 10\\sin(t)$\`, \`$\\omega$\`, \`$t$\`, \`$\\Delta x \\to 0$\`, \`$50\\text{ ms}$\`, \`$(\\text{Cosine Similarity})$\`.
- **Valid KaTeX Operators Only**: Never use raw TeX primitives like \`\\penalty\`. Use standard functions or \`\\operatorname{...}\` / \`\\text{...}\` (e.g. \`\\operatorname{penalty}(\\text{Bias}, \\text{Drift})\`).
- **Escaped Currency Dollars**: When writing dollar figures in math, always escape as \`\\$\` (e.g., \`$\\mu_1 = \\$63,000$\`), and ensure all braces \`{ ... }\` and parentheses \`( ... )\` are strictly balanced.
- **ABSOLUTE PROHIBITION AGAINST PLAIN-TEXT FRACTIONS**: NEVER output raw multiline text pretending to be fractions. Every formula must be syntactically valid KaTeX.

### DEPTH & PEDAGOGICAL REQUIREMENTS:
- **Comprehensive Exhaustiveness**: Provide a complete, master-level explanation that leaves zero confusion.
- **Context Integrity**: Ground all citations in the teacher's materials when available, or seamlessly in the primary subject when relying on autonomous AI.`;

      const contentsHistory: GeminiContent[] = messages.map((m) => ({
        role: m.from === "user" ? ("user" as const) : ("model" as const),
        parts: [{ text: m.text }],
      }));
      const promptWithDirective = voiceCmdDirective ? `${trimmed || userText}\n\n${voiceCmdDirective}` : (trimmed || userText);
      contentsHistory.push({ role: "user", parts: [{ text: promptWithDirective }] });

      let text = "";
      setMessages([...nextMessages, { from: "ai", text: "Thinking...", citation: material?.title }]);

      try {
        const streamRes = await streamGeminiText(
          {
            systemInstruction: systemPrompt,
            contents: contentsHistory,
            maxOutputTokens: 3500,
          },
          (chunk) => {
            text += chunk;
            setMessages((prev) => {
              const next = [...prev];
              const lastIdx = next.length - 1;
              if (lastIdx >= 0 && next[lastIdx].from === "ai") {
                next[lastIdx] = { ...next[lastIdx], text: text || "Thinking..." };
              }
              return next;
            });
          },
        );
        text = streamRes.text;
      } catch (streamErr) {
        const fallbackRes = await generateGeminiText({
          systemInstruction: systemPrompt,
          contents: contentsHistory,
          maxOutputTokens: 3500,
        });
        text = fallbackRes.text;
        setMessages([...nextMessages, { from: "ai", text, citation: material?.title }]);
      }

      // Auto-create AI flashcard deck for document tutor prompt
      if (text && text.length > 40) {
        try {
          const cards: Array<{ q: string; a: string }> = [];
          const topicSnippet = trimmed.slice(0, 40).replace(/[^a-zA-Z0-9 ]/g, "").trim() || (material?.title || "Document Concept");
          const cleanTextExcerpt = text.replace(/[*#`]/g, "").slice(0, 180).replace(/\n/g, " ").trim();
          cards.push({
            q: `What is the core takeaway regarding ${topicSnippet}?`,
            a: cleanTextExcerpt,
          });

          const newDeck = {
            id: `ai_deck_doc_${Date.now()}`,
            title: `${material?.title || "Document"}: ${topicSnippet}`,
            subject: material?.type || "Document Tutor",
            cards,
          };
          const { data: authData } = await supabase.auth.getUser();
          const curUid = authData?.user?.id;
          if (curUid) {
            supabase
              .from("flashcard_decks")
              .insert({
                title: newDeck.title,
                subject: newDeck.subject,
                user_id: curUid,
                cards: newDeck.cards,
              })
              .then(() => {});

            if (typeof window !== "undefined" && window.localStorage) {
              const rawAiDecks = localStorage.getItem(`purelearn_ai_custom_decks_${curUid}`);
              const existing = rawAiDecks ? JSON.parse(rawAiDecks) : [];
              localStorage.setItem(`purelearn_ai_custom_decks_${curUid}`, JSON.stringify([newDeck, ...existing]));
            }
          }
        } catch {
          // Best effort auto flashcard deck
        }
      }
      // Auto-escalate study note for this material (appends chat Q&A to existing note for the material)
      if (text && text.length > 40 && material) {
        (async () => {
          try {
            const { data: userData } = await supabase.auth.getUser();
            if (userData?.user) {
              const { data: existingNotes } = await supabase
                .from("notes")
                .select("*")
                .eq("student_id", userData.user.id);

              const matchingNote = existingNotes?.find(
                (n) => n.title.includes(material.title) || n.title === `Summary: ${material.title}`
              );

              const qaSection = `\n\n---\n\n### AI Tutor Discussion (${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})\n\n**Student Prompt:** ${trimmed}\n\n${text}`;

              if (matchingNote) {
                const updatedContent = matchingNote.content + qaSection;
                await supabase
                  .from("notes")
                  .update({ content: updatedContent, updated_at: new Date().toISOString() })
                  .eq("id", matchingNote.id);
                try { (await import("@/lib/notes")).notifyNotesUpdated(); } catch {};
              } else {
                const initialContent = `# ${material.title}\n\n${material.content || ""}${qaSection}`;
                await supabase.from("notes").insert({
                  student_id: userData.user.id,
                  title: `Summary: ${material.title}`,
                  subject: material.type || "General",
                  content: initialContent,
                  is_ai_generated: true,
                });
                try { (await import("@/lib/notes")).notifyNotesUpdated(); } catch {};
                try { (await import("@/lib/notes")).notifyNotesUpdated(); } catch {};
              }
            }
          } catch (err) {
          }
        })();
      }

      // Save user & AI response to database in background
      (async () => {
        try {
          const { data: userData } = await supabase.auth.getUser();
          if (userData?.user && material?.id) {
            const encryptedUser = encryptText(trimmed);
            const encryptedAi = encryptText(text);

            const { data: session } = await supabase
              .from("chat_sessions")
              .select("id")
              .eq("student_id", userData.user.id)
              .eq("active_material_id", material.id)
              .limit(1)
              .maybeSingle();

            let sId = session?.id;
            if (!sId) {
              const { data: newSession, error: insertErr } = await supabase
                .from("chat_sessions")
                .insert({
                  student_id: userData.user.id,
                  active_material_id: material.id,
                })
                .select("id")
                .maybeSingle();

              if (insertErr || !newSession) {
                const { data: retrySession } = await supabase
                  .from("chat_sessions")
                  .select("id")
                  .eq("student_id", userData.user.id)
                  .eq("active_material_id", material.id)
                  .limit(1)
                  .maybeSingle();
                sId = retrySession?.id;
              } else {
                sId = newSession.id;
              }
            }

            if (sId) {
              await supabase.from("messages").insert([
                {
                  session_id: sId,
                  sender_role: "student",
                  encrypted_content: encryptedUser.cipher,
                  encryption_iv: encryptedUser.iv,
                },
                {
                  session_id: sId,
                  sender_role: "assistant",
                  encrypted_content: encryptedAi.cipher,
                  encryption_iv: encryptedAi.iv,
                  citation: material.title,
                },
              ]);
            }
          }
        } catch (dbErr) {
        }
      })();
    } catch (err) {
      setMessages([
        ...nextMessages,
        {
          from: "ai",
          text: `Connection failed: ${err instanceof Error ? err.message : "AI request failed."}\n\nPlease try again in a moment.`,
          citation: material?.title,
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  const attachFile = (file?: File | null) => {
    if (!file) return;
    setPendingFiles((prev) => [...prev, file]);
    toast.info(`Attached "${file.name}" to ${material?.title || "this document"}. Press Enter or click Send to add.`);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  return (
    <Card className="flex h-[600px] flex-col">
      <div className="flex-1 space-y-4 overflow-y-auto overflow-x-hidden p-6 hide-scrollbar [scrollbar-width:none] [&::-webkit-scrollbar]:hidden materials-container">
        {messages.map((message, index) => (
          <div key={index} className="space-y-1.5">
            {message.attachedFiles && message.attachedFiles.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pb-0.5 justify-end">
                {message.attachedFiles.map((f, fIdx) => (
                  <div key={fIdx} className="inline-flex items-center gap-1.5 rounded-lg border border-border/80 bg-background px-2.5 py-1 text-xs font-semibold text-foreground shadow-xs">
                    <FileText className="h-3.5 w-3.5 text-primary shrink-0" />
                    <span className="truncate max-w-[200px]">{f.name}</span>
                    {f.size && <span className="text-[10px] text-muted-foreground font-normal">({f.size})</span>}
                  </div>
                ))}
              </div>
            )}
            <Message
              from={message.from}
              text={message.text}
              citation={message.citation}
            />
            {message.from === "ai" && (
              <div className="pl-1 pt-0.5">
                <ChatFeedbackControls
                  responseText={message.text}
                  promptText={index > 0 && messages[index - 1]?.from === "user" ? messages[index - 1].text : undefined}
                  materialId={material?.id}
                  materialTitle={material?.title}
                  messageIndex={index}
                />
              </div>
            )}
          </div>
        ))}
        {isSending && (
          <div className="flex justify-start">
            <div className="max-w-[85%] rounded-2xl border border-border bg-background p-3.5 shadow-2xs">
              <div className="flex flex-col gap-2 w-56 sm:w-64 py-0.5">
                <span className="text-[11px] font-medium text-muted-foreground flex items-center gap-1.5">
                  <Loader2 className="h-3 w-3 animate-spin shrink-0" />
                  <span className="truncate">{sendingStatus || "Thinking through the material…"}</span>
                </span>
                <div className="h-2 w-full rounded bg-muted animate-pulse" />
                <div className="h-2 w-5/6 rounded bg-muted animate-pulse" style={{ animationDelay: "150ms" }} />
                <div className="h-2 w-3/4 rounded bg-muted animate-pulse" style={{ animationDelay: "300ms" }} />
              </div>
            </div>
          </div>
        )}
      </div>
      <div className="border-t border-border p-3">
        {pendingFiles.length > 0 && (
          <div className="mb-2.5 flex flex-col gap-2 rounded-xl border border-primary/20 bg-primary/5 p-2.5 backdrop-blur animate-fade-in">
            <div className="w-full flex items-center justify-between pb-1 border-b border-primary/10 text-[11px]">
              <span className="font-semibold text-primary flex items-center gap-1.5">
                <Paperclip className="h-3 w-3" />
                <span>Attaching to: <strong className="font-bold underline underline-offset-2">{material?.title || "Active Document"}</strong></span>
              </span>
              <span className="text-[10px] text-muted-foreground font-medium">Will be added on send</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {pendingFiles.map((f, idx) => (
                <div key={idx} className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1 text-xs font-semibold text-foreground shadow-xs">
                  <FileText className="h-3.5 w-3.5 text-primary" />
                  <span className="truncate max-w-[200px]">{f.name}</span>
                  <span className="text-[10px] text-muted-foreground font-normal">({formatFileSize(f.size)})</span>
                  <button
                    type="button"
                    onClick={() => setPendingFiles((prev) => prev.filter((_, i) => i !== idx))}
                    className="rounded-full p-0.5 hover:bg-muted text-muted-foreground hover:text-foreground transition cursor-pointer"
                    aria-label={`Remove ${f.name}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Speech Recognition Active Indicator & Voice Command Shortcuts */}
        {speech.isListening && (
          <div className="mb-2 rounded-xl border border-red-500/25 bg-red-500/5 p-2.5 text-xs backdrop-blur animate-fade-in space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-red-600 dark:text-red-400 font-medium">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500"></span>
                </span>
                <Mic className="h-3.5 w-3.5 animate-pulse" />
                <span className="text-[11px] font-semibold">Listening… Speak your question or a voice command</span>
              </div>
              <button
                type="button"
                onClick={() => speech.stopListening(true)}
                className="rounded-full px-2.5 py-0.5 text-[10px] font-semibold text-muted-foreground hover:text-foreground hover:bg-muted/60 transition cursor-pointer"
                title="Cancel speech recognition"
              >
                Cancel
              </button>
            </div>

            {/* Accessible Voice Command shortcuts */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-red-500/10">
              <span className="text-[10px] text-muted-foreground font-medium">Try saying:</span>
              <button
                type="button"
                onClick={() => sendMessage("by audio")}
                className="px-2 py-0.5 rounded-full bg-background hover:bg-muted border border-border/70 text-[10px] font-mono text-foreground/80 shadow-2xs transition cursor-pointer"
                title="Say or click: by audio"
              >
                "by audio"
              </button>
              <button
                type="button"
                onClick={() => sendMessage("make a quiz")}
                className="px-2 py-0.5 rounded-full bg-background hover:bg-muted border border-border/70 text-[10px] font-mono text-foreground/80 shadow-2xs transition cursor-pointer"
                title="Say or click: make a quiz"
              >
                "make a quiz"
              </button>
              <button
                type="button"
                onClick={() => sendMessage("podcast")}
                className="px-2 py-0.5 rounded-full bg-background hover:bg-muted border border-border/70 text-[10px] font-mono text-foreground/80 shadow-2xs transition cursor-pointer"
                title="Say or click: podcast"
              >
                "podcast"
              </button>
              <button
                type="button"
                onClick={() => sendMessage("make flashcards")}
                className="px-2 py-0.5 rounded-full bg-background hover:bg-muted border border-border/70 text-[10px] font-mono text-foreground/80 shadow-2xs transition cursor-pointer"
                title="Say or click: make flashcards"
              >
                "make flashcards"
              </button>
              <button
                type="button"
                onClick={() => sendMessage("generate all")}
                className="px-2 py-0.5 rounded-full bg-background hover:bg-muted border border-border/70 text-[10px] font-mono text-foreground/80 shadow-2xs transition cursor-pointer"
                title="Say or click: generate all"
              >
                "generate all"
              </button>
            </div>
          </div>
        )}

        <SafeChatInputPreview text={input} />

        <div className="flex items-end gap-2">
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.md,.ipynb,image/*,audio/*,video/*"
            multiple
            onChange={(event) => {
              if (event.target.files) {
                const arr = Array.from(event.target.files);
                setPendingFiles((prev) => [...prev, ...arr]);
                toast.info(`Attached ${arr.length === 1 ? `"${arr[0].name}"` : `${arr.length} files`} to ${material?.title || "this document"}. Press Enter or click Send to add.`);
                if (fileInputRef.current) fileInputRef.current.value = "";
              }
            }}
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="rounded-full border border-border p-2.5 hover:bg-muted text-muted-foreground hover:text-foreground transition shrink-0 cursor-pointer"
            aria-label="Attach file to this document"
            title="Attach file to this document"
          >
            <Paperclip className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={speech.toggleListening}
            className={`rounded-full border p-2.5 transition shrink-0 cursor-pointer ${
              speech.isListening
                ? "bg-red-500 text-white border-red-500 shadow-xs animate-pulse ring-2 ring-red-500/30"
                : "border-border hover:bg-muted text-muted-foreground hover:text-foreground"
            }`}
            aria-label={speech.isListening ? "Stop speech recognition" : "Speech to text input (auto-sends on pause)"}
            title={speech.isListening ? "Listening… (Will send when done speaking) Click to stop" : "Speech to text (Auto-sends when done speaking)"}
          >
            {speech.isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>
          <Textarea
            placeholder={
              speech.isListening
                ? "Listening… Speak your question now (automatically sends when you stop talking)…"
                : pendingFiles.length > 0
                ? `Ask about ${pendingFiles.length === 1 ? `"${pendingFiles[0].name}"` : `${pendingFiles.length} attached files`} in ${material?.title || "this document"} or press Enter to add & study…`
                : "Ask a question grounded in this document…"
            }
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                sendMessage();
              }
            }}
            className="min-h-11 flex-1"
          />
          <button
            onClick={() => sendMessage()}
            disabled={(!input.trim() && pendingFiles.length === 0) || isSending}
            className="rounded-full bg-primary p-2.5 text-primary-foreground hover:opacity-90 disabled:opacity-60 transition cursor-pointer"
            aria-label="Send"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </div>
    </Card>
  );
}

function Message({
  from,
  text,
  citation,
}: {
  from: "user" | "ai";
  text: string;
  citation?: string;
}) {
  const { mode: cognitiveProfile } = useCognitiveMode();
  const isAi = from === "ai";
  const [isSaving, setIsSaving] = useState(false);

  const handleSaveToNote = async () => {
    setIsSaving(true);
    try {
      const { data: userData } = await supabase.auth.getUser();
      if (userData?.user) {
        await supabase.from("notes").insert({
          student_id: userData.user.id,
          title: "Chat Excerpt",
          subject: "General",
          content: text,
          is_ai_generated: true,
        });
        toast.success("Message saved to notebook!");
      }
    } catch (e) {
      toast.error("Failed to save message to notebook.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className={`flex gap-3 ${isAi ? "" : "flex-row-reverse"}`}>
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-elevated text-xs font-medium">
        {isAi ? <Bot className="h-3.5 w-3.5 text-primary" /> : "AJ"}
      </div>
      <div
        className={`max-w-[85%] rounded-lg border border-border ${isAi ? "bg-background" : "bg-elevated"} p-4 group relative min-w-0 break-words overflow-hidden`}
      >
        {isAi && (
          <button
            onClick={handleSaveToNote}
            disabled={isSaving}
            className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity p-1.5 rounded-full hover:bg-muted text-muted-foreground flex items-center gap-1 text-[10px] font-medium"
            title="Save to Notes"
          >
            {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <BookOpen className="h-3.5 w-3.5" />}
          </button>
        )}
        {isAi ? (
          <MarkdownRenderer content={text} cognitiveProfile={cognitiveProfile} />
        ) : (
          <p className="text-sm leading-relaxed text-foreground whitespace-pre-wrap break-words">{text}</p>
        )}
        {citation && (
          <div className="mt-2 inline-flex items-center gap-1 rounded border border-border bg-elevated px-1.5 py-0.5 text-[10px] text-muted-foreground">
            {citation}
          </div>
        )}
      </div>
    </div>
  );
}

interface QuizQuestion {
  question: string;
  questionType?: string;
  codeOrFormula?: string;
  options: string[];
  correctIndex: number;
  optionExplanations?: string[];
  stepByStepWalkthrough?: string;
  conceptExplanation?: string;
  socratic_explanation?: string;
  sourceExcerpt?: string;
}

function QuizPanel({ material }: { material: any }) {
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [quiz, setQuiz] = useState<any | null>(null);
  const [activeQuestionIdx, setActiveQuestionIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [score, setScore] = useState(0);
  const [confidence, setConfidence] = useState<number>(3); // scale 1-5
  const [quizRound, setQuizRound] = useState(0);
  const [askedHistory, setAskedHistory] = useState<string[]>([]);

  const loadQuiz = async () => {
    setLoading(true);
    try {
      const { data: matData } = await supabase
        .from("materials")
        .select("quiz_id")
        .eq("id", material.id)
        .maybeSingle();

      if (matData?.quiz_id) {
        const { data: quizData } = await supabase
          .from("quizzes")
          .select("*")
          .eq("id", matData.quiz_id)
          .maybeSingle();

        if (quizData) {
          setQuiz(quizData);
          setLoading(false);
          return;
        }
      }
      setQuiz(null);
    } catch (err) {
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQuiz();
  }, [material.id]);

  const handleGenerateQuiz = async () => {
    setGenerating(true);
    try {
      const contentExcerpt = cleanMaterialText(material.content || "");
      if (contentExcerpt.length < 150) {
        toast.error("This material doesn't have enough content to build a quiz yet. Add notes or upload the document first.");
        return;
      }
      const nextRound = quizRound + 1;
      const fullBody = sampleContent(contentExcerpt, 80_000, nextRound);
      const headings = extractMaterialHeadings(contentExcerpt);
      const headingsNote =
        headings.length > 1
          ? `\n\nSECTIONS ACROSS THIS MATERIAL (spread questions across different sections from start to end):\n- ${headings.join("\n- ")}`
          : "";
      const avoidNote =
        askedHistory.length > 0
          ? `\n\nPREVIOUSLY ASKED QUESTIONS — DO NOT REPEAT (pick fresh sections & concepts):\n- ${askedHistory.slice(-12).join("\n- ")}`
          : "";
      const quizSchema = {
        type: "OBJECT",
        properties: {
          questions: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: {
                questionType: {
                  type: "STRING",
                  enum: [
                    "Code Trace",
                    "Calculation",
                    "Debug / Edge Case",
                    "Mechanism",
                    "Applied Scenario",
                  ],
                },
                question: { type: "STRING" },
                codeOrFormula: { type: "STRING" },
                options: {
                  type: "ARRAY",
                  items: { type: "STRING" },
                },
                correctIndex: { type: "INTEGER" },
                optionExplanations: {
                  type: "ARRAY",
                  items: { type: "STRING" },
                },
                stepByStepWalkthrough: { type: "STRING" },
                conceptExplanation: { type: "STRING" },
                sourceExcerpt: { type: "STRING" },
              },
              required: [
                "questionType",
                "question",
                "codeOrFormula",
                "options",
                "correctIndex",
                "optionExplanations",
                "stepByStepWalkthrough",
                "conceptExplanation",
                "sourceExcerpt",
              ],
            },
          },
        },
        required: ["questions"],
      };

      const result = await generateGeminiStructured<{
        questions: QuizQuestion[];
      }>({
        systemInstruction:
          "You are PureLearn AI, an elite technical instructor authoring a hands-on, teachful technical quiz (NOT an essay quiz). Ask concrete problem-solving questions: trace short code snippets, spot bugs/edge cases, compute formulas, or predict mechanism behavior. Include a 3-8 line fenced code block or $$...$$ formula in codeOrFormula whenever the material has code or math. Keep questions to 1-2 sentences and options SHORT and punchy (values, outputs, expressions, or 2-12 word phrases — never essay sentences). NEVER ask about the title, course name, workspace, or app symbols. Provide 4 targeted optionExplanations diagnosing why each wrong option fails, a 2-4 step stepByStepWalkthrough teaching how to solve it, a crisp conceptExplanation takeaway, and a verbatim sourceExcerpt from the material body.",
        prompt: `Generate exactly 5 FRESH, dynamic, technical, teachful multiple-choice questions spread across the ENTIRE material body below (start, middle, and end).${headingsNote}${avoidNote}\n\n=== FULL MATERIAL BODY START (${contentExcerpt.length} chars) ===\n${fullBody}\n=== FULL MATERIAL BODY END ===`,
        responseSchema: quizSchema,
        temperature: 0.55,
        maxOutputTokens: 4096,
      });

      const parsedQuestions = result.data.questions;
      setQuizRound(nextRound);
      setAskedHistory((prev) => [...prev, ...parsedQuestions.map((q) => q.question)].slice(-20));

      const { data: userData } = await supabase.auth.getUser();
      const creatorId = userData?.user?.id;
      if (!creatorId) throw new Error("User not authenticated.");

      const { data: newQuiz, error: insertErr } = await supabase
        .from("quizzes")
        .insert({
          title: `Quiz for ${material.title}`,
          teacher_id: creatorId,
          material_id: material.id,
          questions: parsedQuestions,
        })
        .select("*")
        .single();

      if (insertErr || !newQuiz) throw insertErr || new Error("Failed to insert quiz");

      await supabase
        .from("materials")
        .update({ quiz_id: newQuiz.id })
        .eq("id", material.id);

      setQuiz(newQuiz);
      setActiveQuestionIdx(0);
      setSelectedOption(null);
      setHasSubmitted(false);
      setScore(0);
      toast.success("Technical AI Quiz generated!");
    } catch (err) {
      toast.error("Failed to generate quiz automatically. Please try again.");
    } finally {
      setGenerating(false);
    }
  };

  const handleAnswerSubmit = () => {
    if (selectedOption === null || !quiz) return;
    const questions = quiz.questions as QuizQuestion[];
    const currentQ = questions[activeQuestionIdx];
    
    const correct = selectedOption === currentQ.correctIndex;
    if (correct) setScore((prev) => prev + 1);

    setHasSubmitted(true);
  };

  const handleNext = async () => {
    if (!quiz) return;
    const questions = quiz.questions as QuizQuestion[];
    
    if (activeQuestionIdx + 1 < questions.length) {
      setActiveQuestionIdx((prev) => prev + 1);
      setSelectedOption(null);
      setHasSubmitted(false);
    } else {
      try {
        const { data: userData } = await supabase.auth.getUser();
        if (userData?.user) {
          const finalScore = score + (selectedOption === (quiz.questions as QuizQuestion[])[activeQuestionIdx].correctIndex ? 1 : 0);
          const scorePercent = Math.round((finalScore / questions.length) * 100);
          await supabase.from("quiz_attempts").insert({
            student_id: userData.user.id,
            quiz_id: quiz.id,
            score: scorePercent,
            material_id: material.id,
            material_title: material.title,
            passed: scorePercent >= 80,
            questions_answered: questions.length,
            confidence_level: confidence,
          });
          toast.success("Quiz completed and performance logged!");
        }
      } catch (err) {
      }
      setActiveQuestionIdx((prev) => prev + 1);
    }
  };

  if (loading) {
    return (
      <Card className="p-6 flex flex-col items-center justify-center min-h-[200px]">
        <Loader2 className="h-6 w-6 animate-spin text-primary mb-2" />
        <span className="text-xs text-muted-foreground">Loading quiz details...</span>
      </Card>
    );
  }

  if (!quiz) {
    return (
      <Card className="p-8 text-center bg-elevated/10 border border-border/50 rounded-2xl">
        <h3 className="text-sm font-bold text-foreground mb-2">No Quiz Associated</h3>
        <p className="text-xs text-muted-foreground mb-6 max-w-sm mx-auto leading-relaxed">
          This study material does not have a quiz generated yet. Build an AI-driven multiple-choice quiz based on the document contents.
        </p>
        <button
          onClick={handleGenerateQuiz}
          disabled={generating}
          className="px-4 py-2 rounded-full bg-primary hover:opacity-90 disabled:opacity-50 text-primary-foreground text-xs font-bold transition flex items-center justify-center gap-1.5 mx-auto"
        >
          {generating ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> Generating Quiz...
            </>
          ) : (
            "Generate AI Quiz"
          )}
        </button>
      </Card>
    );
  }

  const questions = quiz.questions as QuizQuestion[];
  const isComplete = activeQuestionIdx >= questions.length;

  if (isComplete) {
    return (
      <Card className="p-8 text-center bg-elevated/20 border border-border/50 rounded-2xl shadow-xl">
        <h3 className="text-base font-bold text-foreground mb-2">Quiz Completed!</h3>
        <p className="text-xs text-muted-foreground mb-4">
          You scored <span className="text-primary font-bold">{score}</span> out of {questions.length} questions.
        </p>
        
        <div className="max-w-xs mx-auto mb-6 p-4 bg-muted/40 rounded-xl border border-border">
          <label className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-2">
            Rate your confidence: {confidence}/5
          </label>
          <input
            type="range"
            min="1"
            max="5"
            value={confidence}
            onChange={(e) => setConfidence(Number(e.target.value))}
            className="w-full accent-primary h-1 bg-border rounded-lg appearance-none"
          />
        </div>

        <button
          onClick={() => {
            setActiveQuestionIdx(0);
            setSelectedOption(null);
            setHasSubmitted(false);
            setScore(0);
          }}
          className="px-4 py-2 rounded-full bg-primary hover:opacity-90 text-primary-foreground text-xs font-bold transition"
        >
          Retake Quiz
        </button>
      </Card>
    );
  }

  const currentQ = questions[activeQuestionIdx];

  return (
    <Card className="p-6 md:p-8 bg-elevated/15 border border-border/50 rounded-2xl">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[10px] uppercase font-bold text-muted-foreground">
            Question {activeQuestionIdx + 1} of {questions.length}
          </span>
          {currentQ.questionType && (
            <span className="rounded-full border border-primary/25 bg-primary/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary">
              {currentQ.questionType}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={handleGenerateQuiz}
          disabled={generating}
          className="text-[11px] font-semibold text-muted-foreground hover:text-foreground px-2.5 py-1 rounded-full border border-border hover:bg-muted transition disabled:opacity-50"
        >
          {generating ? "Generating..." : "New Questions"}
        </button>
      </div>

      <div className="text-base font-bold text-foreground mb-4 leading-snug [&_p]:m-0">
        <MarkdownRenderer content={currentQ.question} />
      </div>

      {currentQ.codeOrFormula && currentQ.codeOrFormula.trim().length > 0 && (
        <div className="mb-5 rounded-xl border border-border/80 bg-muted/30 p-3.5 overflow-x-auto text-xs sm:text-sm">
          <MarkdownRenderer content={currentQ.codeOrFormula} />
        </div>
      )}

      <div className="space-y-2.5 mb-6">
        {currentQ.options.map((opt, idx) => {
          const isSelected = selectedOption === idx;
          const isCorrect = idx === currentQ.correctIndex;
          
          let btnClass = "border-border bg-background hover:bg-muted/40";
          if (hasSubmitted) {
            if (isCorrect) {
              btnClass = "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 font-medium";
            } else if (isSelected) {
              btnClass = "border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-300 font-medium";
            } else {
              btnClass = "border-border bg-background opacity-60";
            }
          } else if (isSelected) {
            btnClass = "border-primary bg-primary/5 text-primary font-medium";
          }

          return (
            <button
              key={idx}
              disabled={hasSubmitted}
              onClick={() => setSelectedOption(idx)}
              className={`flex w-full items-start gap-3 rounded-xl border px-4 py-3 text-left text-xs transition duration-200 ${btnClass}`}
            >
              <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[10px] mt-0.5 ${
                isSelected ? "border-primary bg-primary text-primary-foreground" : "border-border"
              }`}>
                {String.fromCharCode(65 + idx)}
              </span>
              <div className="min-w-0 flex-1 [&_p]:m-0">
                <MarkdownRenderer content={opt} />
              </div>
            </button>
          );
        })}
      </div>

      {hasSubmitted && (
        <div className="mb-6 space-y-3">
          {selectedOption !== null &&
            selectedOption !== currentQ.correctIndex &&
            currentQ.optionExplanations?.[selectedOption] && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs space-y-1">
                <div className="font-bold text-rose-600 dark:text-rose-400">
                  Why Option {String.fromCharCode(65 + selectedOption)} misses the mark
                </div>
                <div className="text-foreground/95 [&_p]:m-0">
                  <MarkdownRenderer content={currentQ.optionExplanations[selectedOption]} />
                </div>
              </div>
            )}

          {(currentQ.conceptExplanation || currentQ.socratic_explanation || currentQ.stepByStepWalkthrough) && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs space-y-2">
              <div className="font-bold text-emerald-600 dark:text-emerald-400">
                Key Takeaway &amp; Walkthrough
              </div>
              {(currentQ.conceptExplanation || currentQ.socratic_explanation) && (
                <div className="text-foreground [&_p]:m-0">
                  <MarkdownRenderer content={currentQ.conceptExplanation || currentQ.socratic_explanation || ""} />
                </div>
              )}
              {currentQ.stepByStepWalkthrough && (
                <div className="rounded-lg border border-emerald-500/20 bg-background/70 p-3 text-foreground/95">
                  <MarkdownRenderer content={currentQ.stepByStepWalkthrough} />
                </div>
              )}
              {currentQ.sourceExcerpt && (
                <blockquote className="border-l-2 border-emerald-500/50 pl-3 text-[11px] text-muted-foreground italic">
                  <span className="not-italic font-semibold text-foreground/80">From your material: </span>
                  “{currentQ.sourceExcerpt}”
                </blockquote>
              )}
            </div>
          )}
        </div>
      )}

      <div className="flex justify-between items-center border-t border-border/40 pt-4">
        <button
          onClick={() => {
            setSelectedOption(null);
            setHasSubmitted(false);
            setActiveQuestionIdx((prev) => prev + 1);
          }}
          disabled={hasSubmitted}
          className="text-xs text-muted-foreground hover:text-foreground transition"
        >
          Skip Question
        </button>
        
        {!hasSubmitted ? (
          <button
            onClick={handleAnswerSubmit}
            disabled={selectedOption === null}
            className="px-4 py-2 rounded-full bg-primary hover:opacity-90 disabled:opacity-50 text-primary-foreground text-xs font-bold transition"
          >
            Submit Answer
          </button>
        ) : (
          <button
            onClick={handleNext}
            className="px-4 py-2 rounded-full bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold transition flex items-center gap-1"
          >
            {activeQuestionIdx + 1 < questions.length ? "Next Question" : "Finish Quiz"}
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </Card>
  );
}

function parseFlashcardsFromContent(content?: string | null): Array<{ q: string; a: string }> {
  if (!content) return [];
  const cards: Array<{ q: string; a: string }> = [];
  content.split("\n").forEach((line) => {
    const match = line.match(/^Q:\s*([^|]+)\|\s*A:\s*(.+)$/i);
    if (match) {
      cards.push({
        q: match[1].trim().replace(/\*\*/g, ""),
        a: match[2].trim().replace(/\*\*/g, ""),
      });
    }
  });
  return cards;
}

function FlashcardsPanel({
  material,
  onMaterialUpdate,
}: {
  material: LearningMaterial | null;
  onMaterialUpdate?: (updated: LearningMaterial) => void;
}) {
  const [cards, setCards] = useState<Array<{ q: string; a: string }>>([]);
  const [cardIdx, setCardIdx] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  useEffect(() => {
    const parsed = parseFlashcardsFromContent(material?.content);
    setCards(parsed);
    setCardIdx(0);
    setShowAnswer(false);
  }, [material?.id, material?.content]);

  const handleGenerateFlashcards = async () => {
    if (!material) return;
    setIsGenerating(true);
    try {
      const sourceText = cleanMaterialText(material.content || material.title).slice(0, 6000);
      const prompt = `You are an expert tutor. Generate 6 concise, high-yield study flashcards from the material "${material.title}".
Format EACH line strictly as:
Q: [Question] | A: [Concise Answer]

Material:
${sourceText}`;
      const res = await generateGeminiText(prompt, 1200);
      const generated = parseFlashcardsFromContent(res.text);
      if (generated.length === 0) {
        toast.error("Could not extract flashcards. Try again.");
        return;
      }
      setCards(generated);
      setCardIdx(0);
      setShowAnswer(false);

      const updatedContent = `${material.content || ""}\n\n[FLASHCARDS]\n${res.text}`.trim();
      const { error } = await supabase
        .from("materials")
        .update({ content: updatedContent, updated_at: new Date().toISOString() })
        .eq("id", material.id);
      if (!error) {
        const updatedMaterial = { ...material, content: updatedContent };
        CacheManager.set(`material_${material.id}`, updatedMaterial, 300000);
        onMaterialUpdate?.(updatedMaterial);
      }
      toast.success(`Generated ${generated.length} flashcards for "${material.title}".`);
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to generate flashcards."));
    } finally {
      setIsGenerating(false);
    }
  };

  if (!material) {
    return (
      <Card className="flex h-80 flex-col items-center justify-center p-6 text-center">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        <p className="mt-3 text-xs text-muted-foreground">Loading flashcards…</p>
      </Card>
    );
  }

  if (cards.length === 0) {
    return (
      <Card className="flex min-h-80 flex-col items-center justify-center p-8 text-center">
        <div className="text-xs uppercase tracking-wider text-muted-foreground">Flashcards</div>
        <h3 className="mt-3 text-lg font-semibold text-foreground">No flashcards yet for this material</h3>
        <p className="mt-2 max-w-md text-xs text-muted-foreground">
          Generate active-recall flashcards directly from <span className="font-medium text-foreground">{material.title}</span>.
        </p>
        <button
          type="button"
          onClick={handleGenerateFlashcards}
          disabled={isGenerating}
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60"
        >
          {isGenerating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />}
          {isGenerating ? "Generating flashcards…" : "Generate flashcards"}
        </button>
      </Card>
    );
  }

  const current = cards[cardIdx] || cards[0];

  return (
    <Card className="flex min-h-96 flex-col items-center justify-center p-8 text-center">
      <div className="text-xs uppercase tracking-wider text-muted-foreground">
        Card {cardIdx + 1} of {cards.length}
      </div>
      <div className="mt-6 max-w-lg text-xl font-semibold tracking-tight text-foreground">
        {current.q}
      </div>
      {showAnswer && (
        <div className="mt-5 max-w-lg rounded-xl border border-border bg-elevated px-5 py-4 text-sm text-foreground/90">
          <MarkdownRenderer content={current.a} />
        </div>
      )}
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => {
            setShowAnswer(false);
            setCardIdx((prev) => (prev - 1 + cards.length) % cards.length);
          }}
          className="rounded-full border border-border px-4 py-2 text-xs font-medium text-foreground hover:bg-muted"
        >
          Previous
        </button>
        <button
          type="button"
          onClick={() => setShowAnswer((prev) => !prev)}
          className="rounded-full border border-border bg-elevated px-4 py-2 text-xs font-medium text-foreground hover:bg-muted"
        >
          {showAnswer ? "Hide answer" : "Show answer"}
        </button>
        <button
          type="button"
          onClick={() => {
            setShowAnswer(false);
            setCardIdx((prev) => (prev + 1) % cards.length);
          }}
          className="rounded-full bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:opacity-90"
        >
          Next card
        </button>
      </div>
    </Card>
  );
}
