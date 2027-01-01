import React, { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/lib/supabase";
import {
  LayoutGrid,
  Library,
  FileText,
  PenTool,
  Layers,
  Gamepad2,
  BarChart3,
  Settings,
  Search,
  X,
} from "lucide-react";

export interface TourStep {
  id: string;
  targetSelector?: string;
  isSidebarIcon?: boolean;
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}

const TOUR_STEPS: TourStep[] = [
  {
    id: "step_dashboard",
    targetSelector: 'a[href="/app"]',
    isSidebarIcon: true,
    title: "AI Tutor & Workspace",
    description:
      "Chat with your Socratic AI tutor, attach documents or YouTube links, generate quizzes, and listen to podcast breakdowns of any material.",
    icon: LayoutGrid,
  },
  {
    id: "step_library",
    targetSelector: 'a[href="/app/library"]',
    isSidebarIcon: true,
    title: "Materials Library",
    description:
      "Browse all your uploaded PDFs, notebooks, slides, and links in one place. Open any document to review its structured outline, summary, or launch a podcast.",
    icon: Library,
  },
  {
    id: "step_notes",
    targetSelector: 'a[href="/app/notes"]',
    isSidebarIcon: true,
    title: "Study Notes",
    description:
      "Capture and organize study guides with Markdown and math equations, or jump straight back into the AI chat where a note originated.",
    icon: FileText,
  },
  {
    id: "step_notepad",
    targetSelector: 'a[href="/app/notepad"]',
    isSidebarIcon: true,
    title: "Handwriting Notepad",
    description:
      "Sketch diagrams or write naturally with a stylus or mouse. Ask the AI tutor to read your handwritten work and turn it into clear study notes.",
    icon: PenTool,
  },
  {
    id: "step_flashcards",
    targetSelector: 'a[href="/app/flashcards"]',
    isSidebarIcon: true,
    title: "Spaced Repetition Flashcards",
    description:
      "Practice active recall with auto-generated or custom flashcard decks. Rate each card to lock key concepts into long-term memory.",
    icon: Layers,
  },
  {
    id: "step_teasers",
    targetSelector: 'a[href="/app/teasers"]',
    isSidebarIcon: true,
    title: "Brain Teasers",
    description:
      "Sharpen your reasoning with quick daily logic and math challenges while building your study streak and earning XP.",
    icon: Gamepad2,
  },
  {
    id: "step_analytics",
    targetSelector: 'a[href="/app/analytics"]',
    isSidebarIcon: true,
    title: "Learning Analytics",
    description:
      "Track your study hours, quiz mastery, XP progress, and weekly consistency across all of your courses.",
    icon: BarChart3,
  },
  {
    id: "step_settings",
    targetSelector: 'a[href="/app/settings"]',
    isSidebarIcon: true,
    title: "Settings & Appearance",
    description:
      "Customize Light or Dark mode, adjust Low Light color temperature, set daily study reminders, and manage your cognitive reading preferences.",
    icon: Settings,
  },
  {
    id: "step_search",
    targetSelector: "#global-search-input",
    isSidebarIcon: false,
    title: "Quick Search (⌘K)",
    description:
      "Press Cmd+K or Ctrl+K from anywhere to search your materials, notes, and flashcards instantly.",
    icon: Search,
  },
];

let tourCompletedInMemory = false;

export function isTourPermanentlyCompleted(): boolean {
  if (tourCompletedInMemory) return true;
  if (typeof window === "undefined") return true;
  try {
    if (localStorage.getItem("purelearn_tour_completed") === "true") return true;
    if (localStorage.getItem("purelearn_tour_dismissed") === "true") return true;
    if (localStorage.getItem("purelearn_tour_skipped") === "true") return true;
    if (sessionStorage.getItem("purelearn_tour_completed") === "true") return true;
    if (document.cookie.includes("purelearn_tour_completed=true")) return true;
  } catch {
    // ignore
  }
  return false;
}

export function markTourAsPermanentlyCompleted() {
  tourCompletedInMemory = true;
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem("purelearn_tour_completed", "true");
      localStorage.setItem("purelearn_tour_dismissed", "true");
      localStorage.setItem("purelearn_tour_skipped", "true");
      sessionStorage.setItem("purelearn_tour_completed", "true");
      document.cookie = "purelearn_tour_completed=true; path=/; max-age=315360000; SameSite=Lax";
    } catch {
      // ignore
    }
  }

  // Also persist to Supabase user profile metadata so it never re-appears across any device or session
  (async () => {
    try {
      const { data } = await supabase.auth.getUser();
      if (data?.user) {
        await supabase.auth.updateUser({
          data: {
            has_completed_tour: true,
            tour_completed: true,
            tour_skipped: true,
            tour_dismissed_at: new Date().toISOString(),
          },
        });
      }
    } catch {
      // ignore
    }
  })();
}

export function startAppTour() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("purelearn:start_tour"));
  }
}

export function InteractiveAppTour() {
  const [isOpen, setIsOpen] = useState(false);
  const [currentStepIdx, setCurrentStepIdx] = useState(0);
  const [targetRect, setTargetRect] = useState<DOMRect | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);

  // Check if tour should auto-start on first ever visit
  useEffect(() => {
    // 1. If already completed or skipped locally, never show it again
    if (isTourPermanentlyCompleted()) {
      return;
    }

    // 2. Also check remote Supabase account metadata in case user previously completed/skipped on another device
    let isCancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    supabase.auth.getUser().then(({ data }) => {
      if (isCancelled) return;
      const meta = data?.user?.user_metadata;
      if (
        meta?.has_completed_tour ||
        meta?.tour_completed ||
        meta?.tour_skipped ||
        meta?.tour_dismissed_at
      ) {
        markTourAsPermanentlyCompleted();
        return;
      }

      // Only if truly never completed or skipped anywhere, schedule auto-start after page finishes loading
      if (!isTourPermanentlyCompleted()) {
        const launch = () => {
          if (isCancelled || isTourPermanentlyCompleted()) return;
          timer = setTimeout(() => {
            if (!isCancelled && !isTourPermanentlyCompleted()) {
              setIsOpen(true);
            }
          }, 1500);
        };
        if (document.readyState === "complete") {
          launch();
        } else {
          window.addEventListener("load", launch, { once: true });
        }
      }
    }).catch(() => {
      // Offline fallback: never re-show if already completed or skipped
      if (!isCancelled && !isTourPermanentlyCompleted()) {
        timer = setTimeout(() => {
          if (!isCancelled && !isTourPermanentlyCompleted()) {
            setIsOpen(true);
          }
        }, 1500);
      }
    });

    return () => {
      isCancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, []);

  // Listen for custom trigger event (e.g. from help or settings)
  useEffect(() => {
    const handleStart = () => {
      setCurrentStepIdx(0);
      setIsOpen(true);
    };
    window.addEventListener("purelearn:start_tour", handleStart);
    return () => window.removeEventListener("purelearn:start_tour", handleStart);
  }, []);

  // Update target element bounding rect & scroll into view smoothly
  const updateTargetPosition = useCallback(() => {
    if (!isOpen) return;
    const step = TOUR_STEPS[currentStepIdx];
    if (!step.targetSelector) {
      setTargetRect(null);
      return;
    }

    const el = document.querySelector(step.targetSelector);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
      const rect = el.getBoundingClientRect();
      setTargetRect(rect);
    } else {
      setTargetRect(null);
    }
  }, [isOpen, currentStepIdx]);

  useEffect(() => {
    // Delay slightly to let route or DOM render
    const t = setTimeout(updateTargetPosition, 100);
    window.addEventListener("resize", updateTargetPosition);
    window.addEventListener("scroll", updateTargetPosition);
    return () => {
      clearTimeout(t);
      window.removeEventListener("resize", updateTargetPosition);
      window.removeEventListener("scroll", updateTargetPosition);
    };
  }, [updateTargetPosition]);

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        handleClose();
      } else if (e.key === "ArrowRight") {
        handleNext();
      } else if (e.key === "ArrowLeft") {
        handlePrev();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, currentStepIdx]);

  const handleNext = () => {
    if (currentStepIdx < TOUR_STEPS.length - 1) {
      setCurrentStepIdx(currentStepIdx + 1);
    } else {
      handleClose();
    }
  };

  const handlePrev = () => {
    if (currentStepIdx > 0) {
      setCurrentStepIdx(currentStepIdx - 1);
    }
  };

  const handleClose = () => {
    setIsOpen(false);
    markTourAsPermanentlyCompleted();
  };

  if (!isOpen) return null;

  const currentStep = TOUR_STEPS[currentStepIdx];
  const IconComponent = currentStep.icon;
  const isLast = currentStepIdx === TOUR_STEPS.length - 1;

  // Compute smart tooltip card placement relative to targetRect
  let cardStyle: React.CSSProperties = {};

  if (targetRect && typeof window !== "undefined") {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const isDesktop = vw >= 768;

    if (isDesktop) {
      if (targetRect.left < vw * 0.35) {
        const topPos = Math.max(20, Math.min(vh - 260, targetRect.top - 16));
        cardStyle = {
          position: "fixed",
          left: `${targetRect.right + 20}px`,
          top: `${topPos}px`,
        };
      } else {
        const leftPos = Math.max(20, Math.min(vw - 380, targetRect.left));
        cardStyle = {
          position: "fixed",
          left: `${leftPos}px`,
          top: `${targetRect.bottom + 18}px`,
        };
      }
    } else {
      cardStyle = {
        position: "fixed",
        bottom: "20px",
        left: "16px",
        right: "16px",
      };
    }
  }

  const isSidebarSpotlight = Boolean(currentStep.isSidebarIcon && targetRect);

  return (
    <div className="fixed inset-0 z-[9999] pointer-events-auto overflow-hidden">
      {targetRect ? (
        <div
          onClick={handleClose}
          className={`fixed pointer-events-auto transition-all duration-200 flex items-center justify-center ${
            isSidebarSpotlight
              ? "rounded-full bg-neutral-950 text-white ring-2 ring-white/85 shadow-xl"
              : "rounded-xl ring-2 ring-white/80"
          }`}
          style={{
            left: Math.max(0, targetRect.left - (isSidebarSpotlight ? 4 : 6)),
            top: Math.max(0, targetRect.top - (isSidebarSpotlight ? 4 : 6)),
            width: targetRect.width + (isSidebarSpotlight ? 8 : 12),
            height: targetRect.height + (isSidebarSpotlight ? 8 : 12),
            boxShadow: "0 0 0 9999px rgba(0, 0, 0, 0.68)",
          }}
        >
          {isSidebarSpotlight && (
            <IconComponent className="h-4 w-4 text-white shrink-0" />
          )}
        </div>
      ) : (
        <div
          className="fixed inset-0 bg-black/65 backdrop-blur-[2px] transition-opacity duration-200"
          onClick={handleClose}
        />
      )}

      {/* Minimal Tour Card */}
      <div
        ref={cardRef}
        style={targetRect ? cardStyle : undefined}
        className={`z-50 w-[calc(100vw-2rem)] sm:w-[360px] bg-card text-card-foreground border border-border shadow-2xl rounded-2xl p-5 animate-in fade-in zoom-in-95 duration-200 ${
          !targetRect ? "fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" : ""
        }`}
      >
        {/* Top Row: Step counter + Skip + Close */}
        <div className="flex items-center justify-between gap-2 mb-3">
          <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
            Step {currentStepIdx + 1} of {TOUR_STEPS.length}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleClose}
              className="px-2 py-1 rounded-md text-[11px] font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
            >
              Skip
            </button>
            <button
              type="button"
              onClick={handleClose}
              className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
              aria-label="Close tour"
              title="Close (Esc)"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Title + Crisp White-on-Black Icon */}
        <div className="flex items-center gap-3 mb-2.5">
          <div className="h-8 w-8 rounded-lg bg-neutral-950 text-white flex items-center justify-center shrink-0">
            <IconComponent className="w-4 h-4 text-white" />
          </div>
          <h3 className="text-sm font-semibold text-foreground leading-snug">
            {currentStep.title}
          </h3>
        </div>

        {/* Concise Description */}
        <p className="text-xs text-muted-foreground leading-relaxed mb-4">
          {currentStep.description}
        </p>

        {/* Footer: Progress Dots + Back / Next */}
        <div className="flex items-center justify-between pt-3.5 border-t border-border/60">
          <div className="flex items-center gap-1">
            {TOUR_STEPS.map((step, idx) => (
              <button
                key={step.id}
                type="button"
                onClick={() => setCurrentStepIdx(idx)}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  idx === currentStepIdx
                    ? "w-4 bg-foreground"
                    : "w-1.5 bg-muted-foreground/30 hover:bg-muted-foreground/60"
                }`}
                aria-label={`Go to step ${idx + 1}`}
              />
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {currentStepIdx > 0 && (
              <button
                type="button"
                onClick={handlePrev}
                className="px-3 py-1.5 rounded-lg text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
              >
                Back
              </button>
            )}
            <button
              type="button"
              onClick={handleNext}
              className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-primary text-primary-foreground hover:opacity-90 transition-opacity cursor-pointer"
            >
              {isLast ? "Finish" : "Next"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
