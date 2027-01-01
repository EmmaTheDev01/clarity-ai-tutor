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
      "Transform written notes and dense proofs into conversational podcasts between two engaging co-hosts you can listen to anywhere.",
    accentColor: "#7c3aed",
    gradientBg: "bg-gradient-to-br from-violet-100 via-indigo-50 to-sky-100 border border-violet-200/70",
    iconBg: "bg-violet-600",
    linkTo: "/features/socratic-audio",
    linkText: "Explore Audio Dialogue",
    renderIllustration: () => (
      <div className="h-16 w-16 md:h-20 md:w-20 rounded-2xl bg-white/90 border border-violet-200/70 flex items-center justify-center text-violet-600 shadow-sm">
        <Headphones className="h-8 w-8 md:h-9 md:w-9" strokeWidth={1.75} />
      </div>
    ),
  },
  {
    id: "tablet-scratchpad",
    badge: "Apple Pencil & Stylus",
    category: "Freehand Canvas",
    title: "Tablet Math Scratchpad",
    description:
      "Sketch math derivations and circuit proofs naturally. Socratic AI analyzes handwritten steps and guides you without spoiling solutions.",
    accentColor: "#2563eb",
    gradientBg: "bg-gradient-to-br from-sky-100 via-blue-50 to-cyan-100 border border-sky-200/70",
    iconBg: "bg-blue-600",
    linkTo: "/features/tablet-scratchpad",
    linkText: "Discover Scratchpad",
    renderIllustration: () => (
      <div className="h-16 w-16 md:h-20 md:w-20 rounded-2xl bg-white/90 border border-sky-200/70 flex items-center justify-center text-blue-600 shadow-sm">
        <PenTool className="h-8 w-8 md:h-9 md:w-9" strokeWidth={1.75} />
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
    accentColor: "#d97706",
    gradientBg: "bg-gradient-to-br from-amber-100 via-orange-50 to-yellow-100 border border-amber-200/70",
    iconBg: "bg-amber-500",
    linkTo: "/features/inchat-commands",
    linkText: "View Command Shortcuts",
    renderIllustration: () => (
      <div className="h-16 w-16 md:h-20 md:w-20 rounded-2xl bg-white/90 border border-amber-200/70 flex items-center justify-center text-amber-600 shadow-sm">
        <Zap className="h-8 w-8 md:h-9 md:w-9" strokeWidth={1.75} />
      </div>
    ),
  },
  {
    id: "cognitive-modes",
    badge: "Neuro-Inclusive",
    category: "Cognitive Diversity",
    title: "Cognitive Diversity Modes",
    description:
      "Tailor your reading engine: ADHD Bionic anchor fixation, OpenDyslexic character spacing, and adjustable Low Light warmth.",
    accentColor: "#059669",
    gradientBg: "bg-gradient-to-br from-emerald-100 via-teal-50 to-cyan-100 border border-emerald-200/70",
    iconBg: "bg-emerald-600",
    linkTo: "/features/cognitive-modes",
    linkText: "Explore Accessibility",
    renderIllustration: () => (
      <div className="h-16 w-16 md:h-20 md:w-20 rounded-2xl bg-white/90 border border-emerald-200/70 flex items-center justify-center text-emerald-600 shadow-sm">
        <SlidersHorizontal className="h-8 w-8 md:h-9 md:w-9" strokeWidth={1.75} />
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
    accentColor: "#e11d48",
    gradientBg: "bg-gradient-to-br from-rose-100 via-pink-50 to-fuchsia-100 border border-rose-200/70",
    iconBg: "bg-rose-600",
    linkTo: "/features/katex-stem",
    linkText: "View Formula Engine",
    renderIllustration: () => (
      <div className="h-16 w-16 md:h-20 md:w-20 rounded-2xl bg-white/90 border border-rose-200/70 flex items-center justify-center text-rose-600 shadow-sm">
        <Calculator className="h-8 w-8 md:h-9 md:w-9" strokeWidth={1.75} />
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
    accentColor: "#ea580c",
    gradientBg: "bg-gradient-to-br from-orange-100 via-amber-50 to-rose-100 border border-orange-200/70",
    iconBg: "bg-orange-500",
    linkTo: "/features/habit-streaks",
    linkText: "Learn About Streaks",
    renderIllustration: () => (
      <div className="h-16 w-16 md:h-20 md:w-20 rounded-2xl bg-white/90 border border-orange-200/70 flex items-center justify-center text-orange-500 shadow-sm">
        <Flame className="h-8 w-8 md:h-9 md:w-9" strokeWidth={1.75} />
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
    accentColor: "#4f46e5",
    gradientBg: "bg-gradient-to-br from-indigo-100 via-purple-50 to-violet-100 border border-indigo-200/70",
    iconBg: "bg-indigo-600",
    linkTo: "/features/spaced-flashcards",
    linkText: "Explore Flashcards",
    renderIllustration: () => (
      <div className="h-16 w-16 md:h-20 md:w-20 rounded-2xl bg-white/90 border border-indigo-200/70 flex items-center justify-center text-indigo-600 shadow-sm">
        <Layers className="h-8 w-8 md:h-9 md:w-9" strokeWidth={1.75} />
      </div>
    ),
  },
];
