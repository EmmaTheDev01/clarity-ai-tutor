import React from "react";
import {
  Headphones,
  PenTool,
  Zap,
  SlidersHorizontal,
  Calculator,
  Flame,
  Layers,
} from "lucide-react";
import { CoverflowItem } from "@/components/CoverflowCarousel";

export const PURELEARN_COVERFLOW_FEATURES: CoverflowItem[] = [
  {
    id: "socratic-audio",
    badge: "Audio Modality",
    category: "Spoken Dialogue",
    title: "Socratic Spoken Audio",
    description:
      "Transform written notes and dense proofs into conversational audio dialogues between two expert co-explainers with natural neural speech.",
    accentColor: "currentColor",
    gradientBg: "bg-elevated border border-border/60",
    iconBg: "bg-primary",
    sealIcon: <Headphones className="h-4 w-4 text-foreground" />,
    linkTo: "/features/socratic-audio",
    linkText: "Explore Audio Dialogue",
    renderIllustration: () => (
      <div className="flex flex-col items-center justify-center gap-3">
        <div className="h-16 w-16 md:h-20 md:w-20 rounded-2xl bg-card border border-border flex items-center justify-center text-foreground shadow-xs">
          <Headphones className="h-8 w-8 md:h-10 md:w-10" />
        </div>
        <div className="flex items-center gap-1.5 h-6">
          {[40, 75, 30, 95, 60, 100, 50, 85, 35, 90, 65, 40].map((h, i) => (
            <span
              key={i}
              className="w-1 bg-foreground/60 rounded-full animate-pulse"
              style={{ height: `${h}%`, animationDelay: `${i * 90}ms` }}
            />
          ))}
        </div>
        <span className="text-[10px] font-mono font-semibold text-muted-foreground bg-card border border-border px-2.5 py-0.5 rounded-full">
          Dual-Speaker Neural Synthesis
        </span>
      </div>
    ),
  },
  {
    id: "tablet-scratchpad",
    badge: "Apple Pencil & Stylus",
    category: "Freehand Canvas",
    title: "Tablet Math Scratchpad",
    description:
      "Sketch math derivations and circuit proofs naturally. Socratic AI Drawer analyzes handwritten steps and guides you without spoiling solutions.",
    accentColor: "currentColor",
    gradientBg: "bg-elevated border border-border/60",
    iconBg: "bg-primary",
    sealIcon: <PenTool className="h-4 w-4 text-foreground" />,
    linkTo: "/features/tablet-scratchpad",
    linkText: "Discover Scratchpad",
    renderIllustration: () => (
      <div className="relative w-full h-full flex flex-col items-center justify-center p-2">
        <div className="relative w-full max-w-[210px] h-28 rounded-xl border border-border bg-card p-2.5 shadow-xs overflow-hidden flex flex-col justify-between">
          <svg
            className="absolute inset-0 h-full w-full pointer-events-none text-foreground/80"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
          >
            <path d="M 15 65 Q 55 10 100 45 T 195 25" />
            <circle cx="100" cy="45" r="3.5" fill="currentColor" />
          </svg>
          <div className="flex items-center justify-between text-[9px] font-mono text-foreground z-10">
            <span>f(x) = x³ - 3x</span>
            <PenTool className="h-3 w-3 text-muted-foreground" />
          </div>
          <div className="text-[8px] font-semibold text-foreground bg-muted px-1.5 py-0.5 rounded w-fit z-10 border border-border">
            Vectorized Stroke
          </div>
        </div>
      </div>
    ),
  },
  {
    id: "inchat-commands",
    badge: "Keyboard Flow",
    category: "Zero Context Switch",
    title: "In-Chat '@' Commands",
    description:
      "Never dig through nested menus. Type @quiz, @flashcards, or @audio with Tab autocomplete directly inside any chat to generate assets instantly.",
    accentColor: "currentColor",
    gradientBg: "bg-elevated border border-border/60",
    iconBg: "bg-primary",
    sealIcon: <Zap className="h-4 w-4 text-foreground" />,
    linkTo: "/features/inchat-commands",
    linkText: "View Command Shortcuts",
    renderIllustration: () => (
      <div className="flex flex-col items-center justify-center gap-2 w-full max-w-[220px]">
        <div className="w-full rounded-xl border border-border bg-card p-2 shadow-xs space-y-1 text-left">
          <div className="flex items-center gap-1.5 px-2 py-1 rounded bg-muted border border-border text-foreground text-[10px] font-bold font-mono">
            <Zap className="h-3 w-3 text-foreground" />
            <span>@quiz</span>
            <span className="text-[8px] text-muted-foreground ml-auto font-sans">Press Tab ⇥</span>
          </div>
          <div className="flex items-center gap-1.5 px-2 py-0.5 text-muted-foreground text-[9px] font-mono">
            <span>@flashcards</span>
          </div>
          <div className="flex items-center gap-1.5 px-2 py-0.5 text-muted-foreground text-[9px] font-mono">
            <span>@audio</span>
          </div>
        </div>
        <span className="text-[9px] font-mono font-semibold text-muted-foreground">
          Instant In-Chat Tool Dispatch
        </span>
      </div>
    ),
  },
  {
    id: "cognitive-modes",
    badge: "Neuro-Inclusive",
    category: "Cognitive Diversity",
    title: "Cognitive Diversity Modes",
    description:
      "Tailor your reading engine: ADHD Bionic anchor fixation, OpenDyslexic character spacing, and low-stimulus sensory warm contrast.",
    accentColor: "currentColor",
    gradientBg: "bg-elevated border border-border/60",
    iconBg: "bg-primary",
    sealIcon: <SlidersHorizontal className="h-4 w-4 text-foreground" />,
    linkTo: "/features/cognitive-modes",
    linkText: "Explore Accessibility",
    renderIllustration: () => (
      <div className="flex flex-col items-center justify-center gap-2.5 text-center px-2">
        <div className="h-14 w-14 rounded-2xl bg-card border border-border flex items-center justify-center text-foreground shadow-xs">
          <SlidersHorizontal className="h-7 w-7" />
        </div>
        <div className="p-2 rounded-lg bg-card border border-border text-[10px] text-foreground leading-snug">
          <b>Neu</b>ro-<b>inc</b>lusive <b>vis</b>ual <b>anch</b>ors
        </div>
        <div className="flex items-center gap-1 text-[8px] font-semibold uppercase tracking-wider text-muted-foreground">
          <span>ADHD</span> • <span>Dyslexia</span> • <span>Low-Light</span>
        </div>
      </div>
    ),
  },
  {
    id: "katex-stem",
    badge: "STEM Precision",
    category: "LaTeX Rendering",
    title: "KaTeX STEM Formatting",
    description:
      "Crystal-clear display for double-dollar LaTeX blocks ($$), multi-line differential equations, matrices, and syntax-highlighted code blocks.",
    accentColor: "currentColor",
    gradientBg: "bg-elevated border border-border/60",
    iconBg: "bg-primary",
    sealIcon: <Calculator className="h-4 w-4 text-foreground" />,
    linkTo: "/features/katex-stem",
    linkText: "View Formula Engine",
    renderIllustration: () => (
      <div className="flex flex-col items-center justify-center gap-2 w-full max-w-[200px]">
        <div className="w-full rounded-xl border border-border bg-card p-3 shadow-xs text-center">
          <p className="font-serif text-sm font-bold text-foreground">
            {"\\oint_C \\mathbf{B} \\cdot d\\boldsymbol{\\ell} = \\mu_0 I_{\\text{enc}}"}
          </p>
          <div className="mt-2 text-[8px] font-mono text-muted-foreground bg-muted py-0.5 rounded">
            MathJax / KaTeX Core
          </div>
        </div>
        <span className="text-[9px] font-mono text-muted-foreground">Unbreakable Copy-Paste</span>
      </div>
    ),
  },
  {
    id: "habit-streaks",
    badge: "Habit Loops",
    category: "Gamification & Hick's Law",
    title: "Daily Streaks & Hick's Law",
    description:
      "Maintain active study momentum. Timezone-aware streaks grant +2x XP multipliers, milestone celebrations, and bespoke SVG achievement badges.",
    accentColor: "currentColor",
    gradientBg: "bg-elevated border border-border/60",
    iconBg: "bg-primary",
    sealIcon: <Flame className="h-4 w-4 text-foreground" />,
    linkTo: "/features/habit-streaks",
    linkText: "Learn About Streaks",
    renderIllustration: () => (
      <div className="flex flex-col items-center justify-center gap-2">
        <div className="h-16 w-16 rounded-2xl bg-card border border-border flex items-center justify-center text-foreground shadow-xs">
          <Flame className="h-8 w-8" />
        </div>
        <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-card border border-border text-foreground font-mono text-xs font-semibold">
          <span>7-Day Streak</span>
          <span className="text-muted-foreground">•</span>
          <span>+2x XP</span>
        </div>
        <span className="text-[9px] text-muted-foreground">Cognitive Fatigue Reduction</span>
      </div>
    ),
  },
  {
    id: "spaced-flashcards",
    badge: "Active Recall",
    category: "Memory Retention",
    title: "Spaced Repetition Decks",
    description:
      "Auto-synthesize precision flashcards from course materials. 3D card flips with difficulty scoring track retention curves and optimize intervals.",
    accentColor: "currentColor",
    gradientBg: "bg-elevated border border-border/60",
    iconBg: "bg-primary",
    sealIcon: <Layers className="h-4 w-4 text-foreground" />,
    linkTo: "/features/spaced-flashcards",
    linkText: "Explore Flashcards",
    renderIllustration: () => (
      <div className="flex flex-col items-center justify-center gap-2 w-full max-w-[200px]">
        <div className="relative w-full h-24 rounded-xl border border-border bg-card p-2.5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-[9px] font-semibold text-muted-foreground">
            <span>Card 14 / 45</span>
            <Layers className="h-3.5 w-3.5 text-foreground" />
          </div>
          <p className="text-xs font-medium text-foreground text-center">
            Define Hebbian Learning rule
          </p>
          <div className="flex items-center justify-center gap-1 text-[8px] font-mono text-muted-foreground">
            <span className="px-1.5 py-0.5 rounded bg-muted">Hard</span>
            <span className="px-1.5 py-0.5 rounded bg-muted">Good</span>
            <span className="px-1.5 py-0.5 rounded bg-primary text-primary-foreground font-semibold">Easy</span>
          </div>
        </div>
        <span className="text-[9px] font-mono text-muted-foreground">
          3D Interactive Flip Engine
        </span>
      </div>
    ),
  },
];
