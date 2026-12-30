import React, { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Globe,
  Headphones,
  HelpCircle,
  Layers,
  Loader2,
  Mic,
  MicOff,
  Paperclip,
  Send,
  SlidersHorizontal,
  Youtube,
  Zap,
} from "lucide-react";
import { Textarea } from "@/components/ui-kit";
import { SafeChatInputPreview } from "@/components/SafeChatInputPreview";
import {
  extractUrlsFromText,
  getCachedParsedLink,
  isYouTubeUrl,
  parseLinkViaServer,
  type ParsedLinkResult,
} from "@/lib/link-parser";

export const MATERIAL_COMMANDS = [
  { id: "quiz", cmd: "@quiz", label: "Material Quiz", desc: "Generate & launch Socratic quiz", icon: HelpCircle },
  { id: "flashcards", cmd: "@flashcards", label: "Flashcards", desc: "Generate precision study flashcards", icon: Layers },
  { id: "audio", cmd: "@audio", label: "Listen (Audio Notes)", desc: "Spoken concept explanation of notes & chat", icon: Headphones },
  { id: "all", cmd: "@all", label: "Generate All", desc: "Quiz + Flashcards + Audio all at once", icon: Zap },
];

export type ChatComposerHandle = {
  getText: () => string;
  setText: (value: string) => void;
  focus: () => void;
};

type ChatComposerProps = {
  isListening: boolean;
  onToggleListening: () => void;
  pendingFilesCount: number;
  firstPendingFileName?: string;
  attachedImagesCount: number;
  activeDocTitle?: string;
  showStudyTools: boolean;
  onToggleStudyTools: () => void;
  onAttachFiles: (files: FileList | null) => void;
  onSend: (text: string) => void;
  onUndoLastUserMessage: () => string | null;
};

export const ChatComposer = React.memo(
  forwardRef<ChatComposerHandle, ChatComposerProps>(function ChatComposer(
    {
      isListening,
      onToggleListening,
      pendingFilesCount,
      firstPendingFileName,
      attachedImagesCount,
      activeDocTitle,
      showStudyTools,
      onToggleStudyTools,
      onAttachFiles,
      onSend,
      onUndoLastUserMessage,
    },
    ref,
  ) {
    const [inputText, setInputText] = useState("");
    const [activeCommandIdx, setActiveCommandIdx] = useState(0);
    const [detectedLinkState, setDetectedLinkState] = useState<{
      url: string;
      status: "parsing" | "ready" | "error";
      data?: ParsedLinkResult;
    } | null>(null);
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const attachInputRef = useRef<HTMLInputElement>(null);
    const latestTextRef = useRef("");
    latestTextRef.current = inputText;

    const detectedUrl = useMemo(() => {
      const urls = extractUrlsFromText(inputText);
      return urls[0] || null;
    }, [inputText]);

    // Immediately recognize and pre-parse YouTube / web links as soon as added to the chat box
    useEffect(() => {
      if (!detectedUrl) {
        setDetectedLinkState(null);
        return;
      }

      const cached = getCachedParsedLink(detectedUrl);
      if (cached) {
        setDetectedLinkState({ url: detectedUrl, status: "ready", data: cached });
        return;
      }

      let cancelled = false;
      setDetectedLinkState({ url: detectedUrl, status: "parsing" });

      const timer = setTimeout(() => {
        void parseLinkViaServer(detectedUrl).then((parsed) => {
          if (cancelled) return;
          if (parsed) {
            setDetectedLinkState({ url: detectedUrl, status: "ready", data: parsed });
          } else {
            setDetectedLinkState({ url: detectedUrl, status: "error" });
          }
        });
      }, 220);

      return () => {
        cancelled = true;
        clearTimeout(timer);
      };
    }, [detectedUrl]);

    useImperativeHandle(
      ref,
      () => ({
        getText: () => latestTextRef.current,
        setText: (value: string) => {
          latestTextRef.current = value;
          setInputText(value);
        },
        focus: () => {
          textareaRef.current?.focus();
        },
      }),
      [],
    );

    const atMatch = useMemo(() => inputText.match(/(?:^|\s)@([a-zA-Z0-9]*)$/), [inputText]);
    const atQuery = atMatch ? atMatch[1].toLowerCase() : null;
    const matchingCommands = useMemo(() => {
      if (atQuery === null) return [];
      const q = atQuery.trim();
      return MATERIAL_COMMANDS.filter(
        (c) =>
          !q ||
          c.cmd.slice(1).startsWith(q) ||
          c.id.startsWith(q) ||
          c.label.toLowerCase().includes(q),
      );
    }, [atQuery]);

    const handleCompleteCommand = (completedCmd: string) => {
      const textarea = textareaRef.current;
      const cursorPos = textarea ? textarea.selectionStart : inputText.length;
      const textBefore = inputText.slice(0, cursorPos);
      const textAfter = inputText.slice(cursorPos);

      const replacedBefore = textBefore.replace(/@([a-zA-Z0-9]*)$/, `${completedCmd} `);
      const newText = replacedBefore + textAfter;

      setInputText(newText);
      setActiveCommandIdx(0);

      setTimeout(() => {
        if (textarea) {
          textarea.focus();
          const newCursorPos = replacedBefore.length;
          textarea.setSelectionRange(newCursorPos, newCursorPos);
        }
      }, 0);
    };

    const triggerSend = () => {
      const current = latestTextRef.current;
      if (!current.trim() && pendingFilesCount === 0 && attachedImagesCount === 0) return;
      setInputText("");
      latestTextRef.current = "";
      if (attachInputRef.current) attachInputRef.current.value = "";
      onSend(current);
    };

    const canSend =
      inputText.trim().length > 0 || pendingFilesCount > 0 || attachedImagesCount > 0;

    return (
      <>
        {/* Floating Autocomplete Popover when user types @ */}
        {atMatch !== null && matchingCommands.length > 0 && (
          <div className="absolute bottom-full left-0 mb-2 w-72 sm:w-84 rounded-xl border border-border bg-card shadow-2xl p-1.5 z-30 animate-in fade-in slide-in-from-bottom-2">
            <div className="px-2 py-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground border-b border-border/50 mb-1 flex items-center justify-between">
              <span>Material Commands</span>
              <span className="text-[9px] text-muted-foreground font-normal flex items-center gap-1">
                Press <kbd className="px-1 py-0.5 rounded bg-muted font-mono text-[9px] border border-border">Tab</kbd> to complete
              </span>
            </div>
            <div className="space-y-0.5">
              {matchingCommands.map((c, idx) => {
                const isSelected = idx === activeCommandIdx;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onMouseEnter={() => setActiveCommandIdx(idx)}
                    onClick={() => handleCompleteCommand(c.cmd)}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-left transition text-xs group cursor-pointer ${
                      isSelected
                        ? "bg-muted text-foreground ring-1 ring-primary/20 font-medium"
                        : "text-foreground hover:bg-muted/60"
                    }`}
                  >
                    <div
                      className={`p-1.5 rounded-md border shrink-0 ${
                        isSelected
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-muted text-foreground border-border"
                      }`}
                    >
                      <c.icon className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-foreground text-xs">{c.cmd}</span>
                        <span className="text-[10px] text-muted-foreground font-medium">{c.label}</span>
                      </div>
                      <p className="text-[10px] text-muted-foreground truncate">{c.desc}</p>
                    </div>
                    <span className="text-[9px] text-muted-foreground font-mono opacity-60">Tab ⇥</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Instant Link Recognition & Pre-Parse Preview Card */}
        {detectedLinkState && (
          <div className="mb-2 flex items-center gap-2.5 rounded-xl border border-border bg-muted/40 px-3 py-2 text-xs animate-in fade-in slide-in-from-bottom-1 duration-150">
            {detectedLinkState.status === "ready" && detectedLinkState.data?.thumbnail ? (
              <img
                src={detectedLinkState.data.thumbnail}
                alt={detectedLinkState.data.title}
                className="h-9 w-14 rounded-md object-cover border border-border shrink-0"
              />
            ) : (
              <div className="h-8 w-8 rounded-lg bg-background border border-border flex items-center justify-center shrink-0">
                {detectedLinkState.status === "parsing" ? (
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                ) : isYouTubeUrl(detectedLinkState.url) ? (
                  <Youtube className="h-4 w-4 text-primary" />
                ) : (
                  <Globe className="h-4 w-4 text-primary" />
                )}
              </div>
            )}
            <div className="min-w-0 flex-1">
              {detectedLinkState.status === "parsing" ? (
                <>
                  <p className="font-semibold text-foreground truncate">
                    {isYouTubeUrl(detectedLinkState.url)
                      ? "Analyzing YouTube video & extracting transcript…"
                      : "Reading web link content…"}
                  </p>
                  <p className="text-[11px] text-muted-foreground truncate">{detectedLinkState.url}</p>
                </>
              ) : detectedLinkState.status === "ready" && detectedLinkState.data ? (
                <>
                  <p className="font-semibold text-foreground truncate">{detectedLinkState.data.title}</p>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground mt-0.5">
                    {detectedLinkState.data.author && (
                      <span className="truncate max-w-[140px]">{detectedLinkState.data.author}</span>
                    )}
                    {detectedLinkState.data.durationFormatted && (
                      <>
                        <span>•</span>
                        <span className="font-mono tabular-nums">{detectedLinkState.data.durationFormatted}</span>
                      </>
                    )}
                    {detectedLinkState.data.hasTranscript ? (
                      <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                        <CheckCircle2 className="h-3 w-3" />
                        Transcript ready ({detectedLinkState.data.transcriptWordCount.toLocaleString()} words)
                      </span>
                    ) : detectedLinkState.data.kind === "youtube" ? (
                      <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                        <CheckCircle2 className="h-3 w-3" />
                        {detectedLinkState.data.chapters && detectedLinkState.data.chapters.length > 0
                          ? `${detectedLinkState.data.chapters.length} chapters • Full video ready`
                          : "Full video analysis ready"}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-primary font-semibold">
                        <CheckCircle2 className="h-3 w-3" />
                        Content parsed
                      </span>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <p className="font-semibold text-foreground truncate">Link recognized</p>
                  <p className="text-[11px] text-muted-foreground truncate">{detectedLinkState.url}</p>
                </>
              )}
            </div>
          </div>
        )}

        <SafeChatInputPreview text={inputText} />

        <Textarea
          id="chat-input"
          ref={textareaRef}
          placeholder={
            isListening
              ? "Listening… Speak your question now (automatically sends when you stop talking)…"
              : pendingFilesCount > 0
                ? `Ask a question about ${pendingFilesCount === 1 ? `"${firstPendingFileName}"` : `${pendingFilesCount} attached documents`} ${activeDocTitle ? `in ${activeDocTitle}` : ""} or press Enter to add & study…`
                : activeDocTitle
                  ? `Ask anything about ${activeDocTitle}… (Type @quiz, @flashcards, @audio, @all)`
                  : "Ask anything across your entire library… (Type @quiz, @flashcards, @audio, @all)"
          }
          value={inputText}
          onChange={(e) => {
            setInputText(e.target.value);
            if (activeCommandIdx !== 0) setActiveCommandIdx(0);
          }}
          onKeyDown={(e) => {
            const isDropdownOpen = atMatch !== null && matchingCommands.length > 0;

            if (isDropdownOpen) {
              if (e.key === "Tab" || (e.key === "Enter" && !e.shiftKey)) {
                e.preventDefault();
                const targetCmd = matchingCommands[activeCommandIdx] || matchingCommands[0];
                if (targetCmd) handleCompleteCommand(targetCmd.cmd);
                return;
              }
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActiveCommandIdx((prev) => (prev + 1) % matchingCommands.length);
                return;
              }
              if (e.key === "ArrowUp") {
                e.preventDefault();
                setActiveCommandIdx((prev) => (prev - 1 + matchingCommands.length) % matchingCommands.length);
                return;
              }
              if (e.key === "Escape") {
                e.preventDefault();
                return;
              }
            }

            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              triggerSend();
            } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
              if (!inputText) {
                e.preventDefault();
                const restored = onUndoLastUserMessage();
                if (restored) setInputText(restored);
              }
            }
          }}
          className="w-full resize-none bg-transparent border-0 focus:ring-0 focus:outline-none text-xs min-h-12 max-h-36 py-2 px-3 text-foreground placeholder:text-muted-foreground"
        />

        <div className="flex items-center justify-between border-t border-border/40 mt-1 pt-2 px-2">
          <div className="flex items-center gap-1.5">
            <input
              ref={attachInputRef}
              type="file"
              className="hidden"
              accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.md,.ipynb,image/*,audio/*,video/*"
              multiple
              onChange={(event) => {
              onAttachFiles(event.target.files);
              event.target.value = "";
            }}
            />
            <button
              type="button"
              onClick={() => attachInputRef.current?.click()}
              className="rounded-full p-1.5 hover:bg-muted text-muted-foreground hover:text-foreground transition shrink-0 cursor-pointer"
              aria-label="Attach file"
              title="Attach file"
            >
              <Paperclip className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onToggleListening}
              className={`rounded-full p-1.5 transition shrink-0 cursor-pointer ${
                isListening
                  ? "bg-red-500 text-white shadow-xs animate-pulse ring-2 ring-red-500/30"
                  : "hover:bg-muted text-muted-foreground hover:text-foreground"
              }`}
              aria-label={isListening ? "Stop speech recognition" : "Speech to text input (auto-sends on pause)"}
              title={
                isListening
                  ? "Listening… (Will send when done speaking) Click to stop"
                  : "Speech to text (Auto-sends when done speaking)"
              }
            >
              {isListening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={onToggleStudyTools}
              className={`rounded-full p-1.5 transition shrink-0 cursor-pointer ${
                showStudyTools
                  ? "bg-primary text-primary-foreground font-bold shadow-xs"
                  : "hover:bg-muted text-muted-foreground hover:text-foreground"
              }`}
              aria-label="Progressive Disclosure: Study Toolkit"
              title="Study Toolkit & AI Controls"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={triggerSend}
            disabled={!canSend}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition shrink-0 ${
              canSend
                ? "bg-primary text-primary-foreground hover:opacity-90 cursor-pointer shadow-xs"
                : "bg-muted text-muted-foreground/60 cursor-not-allowed"
            }`}
            aria-label="Send message"
          >
            <span>Send</span>
            <Send className="h-3 w-3" />
          </button>
        </div>
      </>
    );
  }),
);
