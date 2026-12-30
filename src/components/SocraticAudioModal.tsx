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

function formatPlayTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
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
      <div className="flex items-center justify-between gap-2.5">
        {/* Playback Navigation Buttons */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={session.prevTurn}
            disabled={session.currentTurnIndex === 0}
            className="p-1 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-25 transition cursor-pointer"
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
            className="p-1 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-25 transition cursor-pointer"
            title="Next section"
            aria-label="Next section"
          >
            <SkipForward className="h-3 w-3" />
          </button>
        </div>

        {/* Center: Active Speaker Badge & Truncated Note Snippet (only after speaking starts) */}
        <div
          className="flex-1 min-w-0 flex items-center gap-2 cursor-pointer group"
          onClick={onExpand}
          title="Click to expand audio notes breakdown"
        >
          {session.hasStartedSpeaking ? (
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
                &ldquo;{currentTurn.text}&rdquo;
              </p>
            </>
          ) : (
            <p className="text-xs text-muted-foreground truncate flex items-center gap-1.5 flex-1">
              <Loader2 className="h-3 w-3 animate-spin shrink-0" />
              <span>Preparing podcast audio…</span>
            </p>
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

  const currentTurn = session.turns[session.currentTurnIndex];
  const activeStage = PODCAST_LOADING_STAGES[loadingStageIdx];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-background/80 backdrop-blur-md animate-fade-in">
      <div
        className="relative w-full max-w-2xl bg-card border border-border shadow-2xl rounded-2xl flex flex-col max-h-[92vh] overflow-hidden text-card-foreground"
        role="dialog"
        aria-modal="true"
      >
        {/* Header - Styled with App Colors */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border bg-muted/30">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-primary/10 border border-primary/20 text-primary flex items-center justify-center shadow-xs">
              <Headphones className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-foreground leading-tight">
                  Fact-First Audio Podcast
                </h3>
              </div>
              <p className="text-xs text-muted-foreground truncate max-w-sm sm:max-w-md mt-0.5 font-medium">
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

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {isPreparingAudio ? (
            <div className="flex flex-col items-center justify-center py-16 text-center space-y-4">
              <div className="p-3 rounded-full bg-primary/10 text-primary">
                <Loader2 className="h-8 w-8 animate-spin" />
              </div>
              <div key={loadingStageIdx} className="space-y-1.5 animate-in fade-in duration-300">
                <h4 className="text-sm font-bold text-foreground">{activeStage.title}</h4>
                <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                  {activeStage.subtitle}
                </p>
              </div>
            </div>
          ) : session.turns.length === 0 ? (
            <div className="text-center py-12 space-y-3">
              <p className="text-xs text-muted-foreground">No explanation generated yet.</p>
              <button
                onClick={session.regenerateDialogue}
                className="px-4 py-2 rounded-full text-xs font-semibold bg-primary text-primary-foreground hover:opacity-90 cursor-pointer"
              >
                Generate Audio Notes
              </button>
            </div>
          ) : (
            <>
              {/* Active Speaker Banner with Animated Wave */}
              {currentTurn && (
                <div className="p-4 rounded-xl border border-border bg-muted/30 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`h-9 w-9 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                        currentTurn.speaker === "mentor"
                          ? "bg-primary text-primary-foreground shadow-xs"
                          : "bg-muted text-foreground border border-border"
                      }`}
                    >
                      {currentTurn.speaker === "mentor" ? (
                        <GraduationCap className="h-4 w-4" />
                      ) : (
                        <User className="h-4 w-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-foreground">
                          {currentTurn.roleName || (currentTurn.speaker === "mentor" ? "Cynthia" : "Joel")}
                        </span>
                        <span className="text-[10px] text-muted-foreground uppercase font-semibold">
                          (Co-Host)
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground truncate">
                        Section {session.currentTurnIndex + 1} of {session.turns.length}
                      </p>
                    </div>
                  </div>

                  {/* Animated Wave Indicator */}
                  <div className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-background border border-border">
                    {[1, 2, 3, 4, 5].map((bar) => (
                      <span
                        key={bar}
                        className={`w-1 rounded-full bg-primary transition-all duration-300 ${
                          session.isPlaying
                            ? bar % 2 === 0
                              ? "h-4 animate-pulse"
                              : "h-2.5 animate-bounce"
                            : "h-1.5 opacity-30"
                        }`}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* Spoken Explanation Transcript */}
              <div className="space-y-2.5 pt-1">
                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-muted-foreground px-1">
                  <span>Audio Explanation Transcript</span>
                  <span>Click any line to play</span>
                </div>
                <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                  {session.turns.map((t, idx) => {
                    const isActive = idx === session.currentTurnIndex;
                    const isMentor = t.speaker === "mentor";
                    return (
                      <div
                        id={`audio-turn-${idx}`}
                        key={idx}
                        onClick={() => session.jumpToTurn(idx)}
                        className={`p-3 rounded-xl border text-xs cursor-pointer transition-all duration-200 flex gap-3 ${
                          isActive
                            ? "bg-primary/5 border-primary/50 shadow-xs ring-1 ring-primary/20 scale-[1.005]"
                            : "bg-background border-border/70 hover:border-border hover:bg-muted/30"
                        }`}
                      >
                        <div
                          className={`h-6 w-6 rounded-full flex items-center justify-center shrink-0 text-[10px] font-bold ${
                            isMentor
                              ? "bg-primary/10 text-primary border border-primary/20"
                              : "bg-muted text-muted-foreground border border-border"
                          }`}
                        >
                          {isMentor ? "C" : "J"}
                        </div>
                        <div className="flex-1 space-y-0.5">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-[11px] text-foreground">
                              {t.roleName || (isMentor ? "Cynthia" : "Joel")}
                            </span>
                            {isActive && session.isPlaying && (
                              <span className="flex items-center gap-1 text-[10px] font-semibold text-primary">
                                <Volume2 className="h-3 w-3 animate-pulse" /> Speaking
                              </span>
                            )}
                          </div>
                          <p
                            className={`leading-relaxed ${
                              isActive ? "text-foreground font-medium" : "text-muted-foreground"
                            }`}
                          >
                            {t.text}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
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

          <div className="grid grid-cols-3 items-center gap-2">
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
                title={session.isPlaying ? "Pause" : "Play"}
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
