import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import {
  X,
  Play,
  Pause,
  RotateCcw,
  SkipForward,
  SkipBack,
  Headphones,
  Volume2,
  VolumeX,
  Loader2,
  User,
  GraduationCap,
  Check,
  Maximize2,
  Download,
  ChevronDown,
} from "lucide-react";
import { toast } from "sonner";
import {
  useSocraticAudio,
  type SocraticTurn,
  type SocraticAudioSession,
} from "@/hooks/use-socratic-audio";
import { Skeleton } from "@/components/ui/skeleton";
import podcastCoverImg from "@/assets/podcast-cover.jpg";

function formatPlayTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

/**
 * Studio podcast cover artwork (clean image, no material title overlaid)
 * used in both the expanded podcast modal and the collapsed mini player.
 */
function PodcastCoverArt({
  title,
  size = "lg",
  isPlaying = false,
  onClick,
}: {
  title?: string;
  size?: "sm" | "lg";
  isPlaying?: boolean;
  onClick?: () => void;
}) {
  const altText = title ? `${title} podcast cover` : "Podcast cover";

  if (size === "sm") {
    return (
      <button
        type="button"
        onClick={onClick}
        className="relative h-9 w-9 rounded-lg border border-border bg-muted overflow-hidden shrink-0 shadow-xs group cursor-pointer"
        title="Expand podcast player"
        aria-label="Expand podcast player"
      >
        <img
          src={podcastCoverImg}
          alt={altText}
          className={`h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 ${
            isPlaying ? "scale-[1.03]" : ""
          }`}
        />
        <img
          src="/favicon.png"
          alt="purelearn.ai"
          className="absolute top-0.5 left-0.5 h-2.5 w-2.5 object-contain invert opacity-85 pointer-events-none"
        />
        {isPlaying && (
          <span
            className="absolute bottom-1 right-1 h-2 w-2 rounded-full bg-primary ring-2 ring-background animate-pulse"
            aria-hidden="true"
          />
        )}
      </button>
    );
  }

  return (
    <div
      className={`relative w-44 h-44 sm:w-56 sm:h-56 rounded-2xl border border-border bg-muted shadow-xl overflow-hidden select-none shrink-0 transition-transform duration-500 ${
        isPlaying ? "scale-[1.015]" : ""
      }`}
    >
      <img
        src={podcastCoverImg}
        alt={altText}
        className="h-full w-full object-cover"
      />
      {/* PureLearn logo subtly overlaid in the clean top-left studio negative space */}
      <div className="absolute inset-x-0 top-0 pt-3 px-3 flex justify-start bg-gradient-to-b from-black/35 via-black/10 to-transparent pointer-events-none">
        <img
          src="/logo.png"
          alt="purelearn.ai"
          className="h-4 sm:h-5 w-auto object-contain invert brightness-110 opacity-90 drop-shadow-xs"
        />
      </div>
    </div>
  );
}

/**
 * Docked Mini Audio Popup that stays right on top of the text input
 * when the audio modal is closed, featuring a button on the top right to close it.
 */
export function SocraticAudioMiniPopup({
  session,
  onExpand,
  onClose,
}: {
  session: SocraticAudioSession;
  onExpand: () => void;
  onClose: () => void;
}) {
  const currentTurn = session.turns[session.currentTurnIndex];
  if (!currentTurn) return null;

  const hasExactDuration = session.durationSec > 0;
  const progressPct = hasExactDuration
    ? Math.min(100, (session.currentTimeSec / session.durationSec) * 100)
    : session.turns.length > 1
      ? (session.currentTurnIndex / (session.turns.length - 1)) * 100
      : 100;

  return (
    <div
      className="mb-2 rounded-xl border border-border bg-card shadow-md px-3 py-1.5 transition-all animate-in fade-in slide-in-from-bottom-1 text-foreground"
      role="region"
      aria-label="Audio Notes Player"
    >
      {/* Compact Main Controls & Status Row */}
      <div className="flex items-center justify-between gap-2 sm:gap-2.5">
        {/* Left: Mini Podcast Cover + Playback Navigation */}
        <div className="flex items-center gap-2 shrink-0">
          <PodcastCoverArt
            title={session.materialTitle || "PureLearn Podcast"}
            size="sm"
            isPlaying={session.isPlaying && session.hasStartedSpeaking}
            onClick={onExpand}
          />
          <div className="flex items-center gap-0.5 sm:gap-1">
            <button
              type="button"
              onClick={session.prevTurn}
              disabled={session.currentTurnIndex === 0}
              className="p-1 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-25 transition cursor-pointer hidden xs:inline-flex sm:inline-flex"
              title="Previous section"
              aria-label="Previous section"
            >
              <SkipBack className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={session.togglePlay}
              className="h-7 w-7 rounded-full bg-primary text-primary-foreground hover:opacity-90 transition flex items-center justify-center cursor-pointer shadow-xs shrink-0"
              title={session.isPlaying ? "Pause" : "Play"}
              aria-label={session.isPlaying ? "Pause" : "Play"}
            >
              {session.isSynthesizingAudio ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : session.isPlaying ? (
                <Pause className="h-3 w-3" />
              ) : (
                <Play className="h-3 w-3 ml-0.5" />
              )}
            </button>
            <button
              type="button"
              onClick={session.nextTurn}
              disabled={session.currentTurnIndex >= session.turns.length - 1}
              className="p-1 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-25 transition cursor-pointer hidden xs:inline-flex sm:inline-flex"
              title="Next section"
              aria-label="Next section"
            >
              <SkipForward className="h-3 w-3" />
            </button>
          </div>
        </div>

        {/* Center: Active Speaker Badge & Live Real-Time Subtitle (only after speaking starts) */}
        <div
          className="flex-1 min-w-0 flex items-center gap-2 cursor-pointer group"
          onClick={onExpand}
          title="Click to expand podcast player"
        >
          {session.podcastError && !session.hasStartedSpeaking ? (
            <p className="text-xs font-medium text-destructive truncate flex-1">
              {session.podcastError}
            </p>
          ) : session.hasStartedSpeaking ? (
            <>
              <span
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold border shrink-0 ${
                  currentTurn.speaker === "student"
                    ? "bg-primary/10 text-primary border-primary/20"
                    : "bg-muted text-foreground border-border"
                }`}
              >
                {currentTurn.speaker === "student" ? (
                  <User className="h-2.5 w-2.5" />
                ) : (
                  <GraduationCap className="h-2.5 w-2.5 text-primary" />
                )}
                {currentTurn.roleName || (currentTurn.speaker === "student" ? "Joel" : "Cynthia")}
              </span>

              <p className="text-xs text-muted-foreground truncate group-hover:text-foreground transition-colors flex-1">
                {session.activeSubtitle || currentTurn.text}
              </p>
            </>
          ) : (
            <div className="flex items-center gap-2 flex-1 min-w-0" aria-label="Preparing podcast audio">
              <Skeleton className="h-5 w-14 rounded shrink-0" />
              <Skeleton className="h-3.5 flex-1 max-w-[220px] rounded" />
            </div>
          )}
        </div>

        {/* Right Action Items: Play Time, Speed, Expand, Close */}
        <div className="flex items-center gap-1.5 shrink-0 text-xs">
          <span className="text-[10px] font-mono text-muted-foreground tabular-nums px-1">
            {formatPlayTime(session.currentTimeSec)}
            {hasExactDuration ? ` / ${formatPlayTime(session.durationSec)}` : ""}
          </span>
          <span className="text-[10px] font-mono px-1 py-0.5 rounded bg-muted text-muted-foreground border border-border hidden md:inline">
            {session.playbackSpeed}x
          </span>
          <button
            type="button"
            onClick={onExpand}
            className="p-1 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition cursor-pointer"
            title="Expand to full explanation"
            aria-label="Expand audio"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition cursor-pointer"
            title="Close audio player"
            aria-label="Close audio popup"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Slim Interactive Timeline Scrubber */}
      <div className="relative mt-1 group">
        <div className="w-full bg-muted rounded-full h-1 overflow-hidden border border-border/40">
          <div
            className="bg-primary h-full transition-all duration-150 rounded-full"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <input
          type="range"
          min={0}
          max={hasExactDuration ? session.durationSec : Math.max(0, session.turns.length - 1)}
          step={hasExactDuration ? 0.25 : 1}
          value={hasExactDuration ? Math.min(session.durationSec, session.currentTimeSec) : session.currentTurnIndex}
          onChange={(e) =>
            hasExactDuration
              ? session.seekToTime(Number(e.target.value))
              : session.jumpToTurn(Number(e.target.value))
          }
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
          title="Drag or click to seek timeline"
          aria-label="Seek timeline"
        />

        <div
          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-2.5 w-2.5 rounded-full bg-primary border-2 border-background shadow-xs pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity"
          style={{ left: `${progressPct}%` }}
        />
      </div>
    </div>
  );
}

export interface SocraticAudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  materialTitle?: string | null;
  materialContent?: string | null;
  materialId?: string | null;
  session?: SocraticAudioSession;
}

const PODCAST_LOADING_STAGES = [
  {
    title: "Hunting for a surprising opening fun fact…",
    subtitle: "Finding a vivid real-world hook tied directly to your study notes.",
  },
  {
    title: "Mapping out every core concept…",
    subtitle: "Extracting key mechanisms, formulas, and takeaways so nothing important is skipped.",
  },
  {
    title: "Writing witty host & expert banter…",
    subtitle: "Crafting relatable everyday analogies and fun, human back-and-forth.",
  },
  {
    title: "Myth-busting classic student traps…",
    subtitle: "Spotting common misconceptions and turning them into memorable moments.",
  },
  {
    title: "Polishing natural spoken cadence…",
    subtitle: "Tuning rhythm, pauses, and storytelling flow so it sounds like a real show.",
  },
  {
    title: "Warming up host voices…",
    subtitle: "Getting Host and Expert behind the mic and ready to hit record.",
  },
];

/**
 * Full Audio Podcast Modal Dialog with transcript and playback controls.
 */
export function SocraticAudioModal({
  isOpen,
  onClose,
  session: propSession,
}: SocraticAudioModalProps) {
  if (!isOpen) return null;
  if (propSession) {
    return <SocraticAudioModalContent onClose={onClose} session={propSession} />;
  }
  return <SocraticAudioModalWithFallback onClose={onClose} />;
}

function SocraticAudioModalWithFallback({ onClose }: { onClose: () => void }) {
  const fallbackSession = useSocraticAudio();
  return <SocraticAudioModalContent onClose={onClose} session={fallbackSession} />;
}

function SocraticAudioModalContent({
  onClose,
  session,
}: {
  onClose: () => void;
  session: SocraticAudioSession;
}) {
  const [loadingStageIdx, setLoadingStageIdx] = useState(0);
  const [speedMenuOpen, setSpeedMenuOpen] = useState(false);
  const speedMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!speedMenuOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (speedMenuRef.current && !speedMenuRef.current.contains(event.target as Node)) {
        setSpeedMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [speedMenuOpen]);

  const isPreparingAudio =
    session.isLoading ||
    session.isSynthesizingAudio ||
    (session.turns.length > 0 && !session.hasStartedSpeaking);

  useEffect(() => {
    if (!isPreparingAudio) {
      setLoadingStageIdx(0);
      return;
    }
    const interval = setInterval(() => {
      setLoadingStageIdx((prev) => (prev + 1) % PODCAST_LOADING_STAGES.length);
    }, 2200);
    return () => clearInterval(interval);
  }, [isPreparingAudio]);

  // Keyboard playback shortcuts: Space (Play/Pause), Left Arrow (-5s), Right Arrow (+5s)
  useEffect(() => {
    const SEEK_STEP_SECONDS = 5;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      const target = event.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        if (
          tag === "TEXTAREA" ||
          tag === "SELECT" ||
          target.isContentEditable ||
          (tag === "INPUT" && (target as HTMLInputElement).type !== "range")
        ) {
          return;
        }
      }

      if (session.turns.length === 0 || session.isLoading) return;

      if (event.code === "Space" || event.key === " ") {
        event.preventDefault();
        session.togglePlay();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        if (session.durationSec > 0) {
          session.seekToTime(Math.max(0, session.currentTimeSec - SEEK_STEP_SECONDS));
        } else {
          session.prevTurn();
        }
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        if (session.durationSec > 0) {
          session.seekToTime(Math.min(session.durationSec, session.currentTimeSec + SEEK_STEP_SECONDS));
        } else {
          session.nextTurn();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [session]);

  const currentTurn = session.turns[session.currentTurnIndex];
  const activeStage = PODCAST_LOADING_STAGES[loadingStageIdx];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-background/80 backdrop-blur-md animate-fade-in">
      <div
        className="relative w-full max-w-lg sm:max-w-xl bg-card border border-border shadow-2xl rounded-2xl flex flex-col max-h-[92dvh] overflow-hidden text-card-foreground"
        role="dialog"
        aria-modal="true"
      >
        {/* Header - Styled with App Colors */}
        <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3.5 border-b border-border bg-muted/30">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-primary/10 border border-primary/20 text-primary flex items-center justify-center shadow-xs shrink-0">
              <Headphones className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-foreground leading-tight truncate">
                The Pure Learn
              </h3>
              <p className="text-[11px] sm:text-xs text-muted-foreground truncate mt-0.5 font-medium">
                {session.materialTitle || "Active Study Material"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {session.canDownloadPodcast && !isPreparingAudio && session.turns.length > 0 && (
              <button
                type="button"
                onClick={() => void session.downloadPodcast()}
                disabled={session.isDownloadingPodcast}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-semibold bg-background border border-border hover:border-primary/50 hover:bg-muted text-foreground disabled:opacity-60 transition cursor-pointer"
                title="Download full podcast audio (.wav)"
                aria-label="Download podcast"
              >
                {session.isDownloadingPodcast ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                    <span className="tabular-nums">
                      {session.downloadProgress
                        ? `${session.downloadProgress.completed}/${session.downloadProgress.total}`
                        : "Preparing…"}
                    </span>
                  </>
                ) : (
                  <>
                    <Download className="h-3.5 w-3.5 text-primary" />
                    <span className="hidden sm:inline">Download</span>
                  </>
                )}
              </button>
            )}
            <button
              onClick={onClose}
              className="p-2 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition cursor-pointer"
              aria-label="Close"
              title="Close modal (minimizes to chat bar)"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body Content: Centered Cover Art + Live Real-Time Subtitles */}
        <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8 sm:py-8 flex flex-col items-center justify-center">
          {isPreparingAudio ? (
            <div className="flex flex-col items-center justify-center text-center space-y-5 sm:space-y-6 w-full">
              {/* Podcast Cover Skeleton matching the exact 1:1 cover dimensions */}
              <div className="relative w-44 h-44 sm:w-56 sm:h-56 rounded-2xl border border-border/70 bg-muted/40 overflow-hidden p-3.5 flex flex-col justify-between shrink-0">
                <Skeleton className="h-4 w-20 rounded-md" />
                <div className="flex items-center justify-center my-auto">
                  <Skeleton className="h-16 w-16 sm:h-20 sm:w-20 rounded-full" />
                </div>
                <Skeleton className="h-5 w-3/4 mx-auto rounded-md" />
              </div>

              {/* Active Speaker Pill & Live Subtitle Skeleton */}
              <div className="w-full max-w-md flex flex-col items-center space-y-3">
                <Skeleton className="h-7 w-28 rounded-full" />
                <div className="min-h-[4.5rem] sm:min-h-[5rem] w-full flex flex-col items-center justify-center gap-2.5 px-4">
                  <Skeleton className="h-4 w-11/12 rounded-md" />
                  <Skeleton className="h-4 w-3/4 rounded-md" />
                  <p
                    key={loadingStageIdx}
                    className="text-[11px] font-medium text-muted-foreground pt-1 animate-in fade-in duration-300"
                  >
                    {activeStage.title}
                  </p>
                </div>
              </div>
            </div>
          ) : session.turns.length === 0 ? (
            <div className="text-center py-10 space-y-3">
              <p className="text-xs text-muted-foreground">No podcast generated yet.</p>
              <button
                type="button"
                onClick={session.regenerateDialogue}
                className="px-4 py-2 rounded-full text-xs font-semibold bg-primary text-primary-foreground hover:opacity-90 cursor-pointer"
              >
                Generate Podcast
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center w-full space-y-5 sm:space-y-6">
              {/* Dynamically Generated Podcast Cover */}
              <PodcastCoverArt
                title={session.materialTitle || "Active Study Material"}
                size="lg"
                isPlaying={session.isPlaying && session.hasStartedSpeaking}
              />

              {/* Active Speaker Pill + Live Real-Time Subtitle Caption */}
              <div className="w-full max-w-md flex flex-col items-center text-center space-y-3">
                {currentTurn && session.hasStartedSpeaking && (
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-border bg-muted/40">
                    <span
                      className={`h-5 w-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                        currentTurn.speaker === "mentor"
                          ? "bg-primary text-primary-foreground"
                          : "bg-background text-foreground border border-border"
                      }`}
                    >
                      {currentTurn.speaker === "mentor" ? "C" : "J"}
                    </span>
                    <span className="text-xs font-bold text-foreground">
                      {currentTurn.roleName || (currentTurn.speaker === "mentor" ? "Cynthia" : "Joel")}
                    </span>
                    <div className="flex items-center gap-0.5 h-3" aria-hidden="true">
                      {[1, 2, 3].map((bar) => (
                        <span
                          key={bar}
                          className={`w-0.5 rounded-full bg-primary transition-all duration-300 ${
                            session.isPlaying
                              ? bar === 2
                                ? "h-3 animate-pulse"
                                : "h-2 animate-bounce"
                              : "h-1 opacity-30"
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                )}

                {/* Real-time subtitle display (fixed min-height prevents layout jump) */}
                <div
                  className="min-h-[4.5rem] sm:min-h-[5rem] w-full flex items-center justify-center px-2"
                  aria-live="polite"
                >
                  {session.podcastError && !session.hasStartedSpeaking ? (
                    <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-center">
                      <p className="text-xs sm:text-sm font-medium text-destructive leading-relaxed">
                        {session.podcastError}
                      </p>
                    </div>
                  ) : session.hasStartedSpeaking && (session.activeSubtitle || currentTurn?.text) ? (
                    <p
                      key={`${session.currentTurnIndex}-${session.activeSubtitle}`}
                      className="text-sm sm:text-base font-medium text-foreground leading-relaxed animate-in fade-in duration-200"
                    >
                      {session.activeSubtitle || currentTurn?.text}
                    </p>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Tap Play to listen to The Pure Learn with Cynthia &amp; Joel.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Playback Controls */}
        <div className="border-t border-border p-4 bg-muted/20 space-y-3">
          {/* Interactive Seekable Timeline Scrubber with Live Play Time */}
          {(() => {
            const hasExactDuration = session.durationSec > 0;
            const progressPct = hasExactDuration
              ? Math.min(100, (session.currentTimeSec / session.durationSec) * 100)
              : session.turns.length > 1
                ? (session.currentTurnIndex / (session.turns.length - 1)) * 100
                : 100;
            return (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-muted-foreground font-medium">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-foreground tabular-nums">
                      {formatPlayTime(session.currentTimeSec)}
                    </span>
                    <span className="text-[10px] text-muted-foreground">
                      • Section {session.currentTurnIndex + 1} of {session.turns.length}
                    </span>
                  </div>
                  <div className="font-mono text-[11px] text-muted-foreground tabular-nums">
                    {hasExactDuration ? formatPlayTime(session.durationSec) : "--:--"}
                  </div>
                </div>

                <div className="relative flex items-center group py-1.5">
                  {/* Background Visual Track */}
                  <div className="w-full h-2 bg-muted rounded-full overflow-hidden border border-border/60 relative">
                    <div
                      className="h-full bg-primary transition-all duration-150 rounded-full"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>

                  {/* Accessible Range Input layered directly on top for smooth scrubbing & seeking */}
                  <input
                    type="range"
                    min={0}
                    max={hasExactDuration ? session.durationSec : Math.max(0, session.turns.length - 1)}
                    step={hasExactDuration ? 0.25 : 1}
                    value={hasExactDuration ? Math.min(session.durationSec, session.currentTimeSec) : session.currentTurnIndex}
                    onChange={(e) =>
                      hasExactDuration
                        ? session.seekToTime(Number(e.target.value))
                        : session.jumpToTurn(Number(e.target.value))
                    }
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                    title="Drag or click anywhere to seek timeline"
                    aria-label="Seek Audio Notes timeline"
                  />

                  {/* Scrubber Thumb Indicator that expands on hover */}
                  <div
                    className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-4 w-4 rounded-full bg-background border-2 border-primary shadow-md pointer-events-none transition-transform group-hover:scale-125"
                    style={{ left: `${progressPct}%` }}
                  />
                </div>
              </div>
            );
          })()}

          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-1.5 sm:gap-2">
            {/* Left: Speed Dropdown */}
            <div className="justify-self-start relative" ref={speedMenuRef}>
              <button
                type="button"
                onClick={() => setSpeedMenuOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-background border border-border hover:border-primary/50 hover:bg-muted text-xs font-semibold text-foreground transition cursor-pointer tabular-nums"
                title="Playback speed"
                aria-label="Playback speed"
                aria-expanded={speedMenuOpen}
                aria-haspopup="listbox"
              >
                <span>{session.playbackSpeed === 0.96 ? "1.0x" : `${session.playbackSpeed}x`}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-muted-foreground transition-transform ${
                    speedMenuOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {speedMenuOpen && (
                <div
                  role="listbox"
                  aria-label="Select playback speed"
                  className="absolute bottom-full left-0 mb-2 w-28 rounded-xl border border-border bg-card shadow-lg p-1 z-30 animate-in fade-in slide-in-from-bottom-1 duration-150"
                >
                  {[
                    { value: 0.8, label: "0.8x" },
                    { value: 0.96, label: "1.0x" },
                    { value: 1.1, label: "1.1x" },
                    { value: 1.25, label: "1.25x" },
                    { value: 1.5, label: "1.5x" },
                  ].map((opt) => {
                    const isSelected = session.playbackSpeed === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => {
                          session.setPlaybackSpeed(opt.value);
                          setSpeedMenuOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer tabular-nums ${
                          isSelected
                            ? "bg-primary/10 text-primary"
                            : "text-foreground hover:bg-muted"
                        }`}
                      >
                        <span>{opt.label}</span>
                        {isSelected && <Check className="h-3.5 w-3.5 text-primary" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Center: Main Playback Controls */}
            <div className="justify-self-center flex items-center gap-2">
              <button
                type="button"
                onClick={session.prevTurn}
                disabled={session.currentTurnIndex === 0 || session.turns.length === 0}
                className="p-2 rounded-full border border-border bg-background hover:bg-muted disabled:opacity-30 disabled:cursor-not-allowed transition text-foreground cursor-pointer"
                title="Previous Section"
              >
                <SkipBack className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={session.togglePlay}
                disabled={session.turns.length === 0 || session.isLoading}
                className="h-11 w-11 rounded-full bg-primary text-primary-foreground hover:opacity-90 shadow-md flex items-center justify-center transition disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                title={session.isPlaying ? "Pause (Space)" : "Play (Space)"}
              >
                {session.isPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5 ml-0.5" />}
              </button>

              <button
                type="button"
                onClick={session.nextTurn}
                disabled={session.currentTurnIndex >= session.turns.length - 1 || session.turns.length === 0}
                className="p-2 rounded-full border border-border bg-background hover:bg-muted disabled:opacity-30 disabled:cursor-not-allowed transition text-foreground cursor-pointer"
                title="Next Section"
              >
                <SkipForward className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={session.restart}
                disabled={session.turns.length === 0}
                className="p-2 rounded-full border border-border bg-background hover:bg-muted disabled:opacity-30 disabled:cursor-not-allowed transition text-muted-foreground hover:text-foreground cursor-pointer"
                title="Restart Audio"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>

            {/* Right: Mute and Re-generate */}
            <div className="justify-self-end flex items-center gap-1.5">
              <button
                type="button"
                onClick={session.toggleMute}
                className="p-2 rounded-full border border-border bg-background hover:bg-muted text-muted-foreground hover:text-foreground transition cursor-pointer"
                title={session.isMuted ? "Unmute" : "Mute"}
              >
                {session.isMuted ? <VolumeX className="h-4 w-4 text-destructive" /> : <Volume2 className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={session.regenerateDialogue}
                disabled={session.isLoading}
                className="p-2 rounded-full border border-border bg-background hover:bg-muted text-muted-foreground hover:text-foreground transition disabled:opacity-40 cursor-pointer"
                title="Regenerate Audio Explanation"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
