export interface FeatureDetail {
  slug: string;
  badge: string;
  category: string;
  title: string;
  headline: string;
  summary: string;
  ctaLabel: string;
  appRoute: string;
  highlights: {
    title: string;
    description: string;
  }[];
  workflow: {
    step: string;
    title: string;
    description: string;
  }[];
  scenario: {
    label: string;
    title: string;
    description: string;
    outcome: string;
  };
  specs: {
    label: string;
    value: string;
  }[];
}

export const FEATURE_DETAILS: Record<string, FeatureDetail> = {
  "socratic-audio": {
    slug: "socratic-audio",
    badge: "Audio Modality",
    category: "Spoken Dialogue",
    title: "Socratic Spoken Audio",
    headline: "Listen to your notes as a natural two-speaker study dialogue.",
    summary:
      "Turn dense lecture slides, textbooks, and chat threads into conversational spoken breakdowns. Two co-explainers walk through the core intuition, ask clarifying questions, and unpack formulas aloud so you can revise on the move.",
    ctaLabel: "Try Audio Notes in Workspace",
    appRoute: "/app",
    highlights: [
      {
        title: "Dual-Speaker Socratic Format",
        description:
          "Instead of a monotonous text-to-speech readout, concepts are unpacked through a natural back-and-forth dialogue that anticipates student questions.",
      },
      {
        title: "Grounded in Your Material",
        description:
          "Every spoken explanation pulls directly from your uploaded PDFs, notes, and active chat thread—never generic filler.",
      },
      {
        title: "One-Command Generation",
        description:
          "Type @audio inside any chat or open your material workspace to synthesize a spoken breakdown in seconds.",
      },
      {
        title: "Built for Auditory & On-the-Go Learners",
        description:
          "Review complex derivations during commutes, walks, or screen breaks while reinforcing retention through a second sensory channel.",
      },
    ],
    workflow: [
      {
        step: "01",
        title: "Select a document or chat",
        description: "Open any uploaded PDF, lecture note, or active study conversation in your workspace.",
      },
      {
        step: "02",
        title: "Trigger @audio",
        description: "Type @audio in chat or tap the Listen control to script and synthesize a focused dialogue.",
      },
      {
        step: "03",
        title: "Listen, pause & follow up",
        description: "Replay tricky sections and immediately ask follow-up questions in chat or voice mode.",
      },
    ],
    scenario: {
      label: "Real-World Study Scenario",
      title: "Revising a 40-page thermodynamics chapter before class",
      description:
        "Instead of rereading the same pages passively, you trigger @audio on your chapter notes. The Lead Explainer introduces entropy and Carnot efficiency while the Co-Learner asks why reversible processes bound real engine output.",
      outcome: "You arrive at lecture already grasping the conceptual arc and ready to tackle problem sets.",
    },
    specs: [
      { label: "Trigger", value: "@audio command or Listen button" },
      { label: "Format", value: "Dual-speaker conversational script" },
      { label: "Grounding", value: "100% anchored to your uploaded notes" },
      { label: "Availability", value: "Web, mobile browser & tablet" },
    ],
  },

  "tablet-scratchpad": {
    slug: "tablet-scratchpad",
    badge: "Apple Pencil & Stylus",
    category: "Freehand Canvas",
    title: "Tablet Math Scratchpad",
    headline: "Write out equations and diagrams by hand—get Socratic hints on your steps.",
    summary:
      "Built for touchscreens, Apple Pencil, and desktop drawing. Sketch calculus derivations, circuit diagrams, or algorithm traces naturally on a responsive vector canvas, then let PureLearn inspect your handwriting and nudge you past mistakes without giving away the answer.",
    ctaLabel: "Open Tablet Scratchpad",
    appRoute: "/app/notepad",
    highlights: [
      {
        title: "Vectorized Stylus & Touch Engine",
        description:
          "Smooth, pressure-aware strokes with Pen, Calligraphy, Highlighter, and Eraser tools, plus optional Stylus-Only palm rejection.",
      },
      {
        title: "AI Vision Socratic Hinting",
        description:
          "Tap Analyze to let PureLearn read your handwritten work, extract LaTeX formulas, spot algebraic slips, and offer a targeted next-step hint.",
      },
      {
        title: "Custom Paper & Theme Presets",
        description:
          "Switch between Blank, Ruled, Grid, and Dot paper across Light, Dark, Yellow Pad, and Sepia surfaces to match how you think.",
      },
      {
        title: "Cloud Save & Excel Study Export",
        description:
          "Save unlimited scratchpads to your library, link them to notes, and export your AI study guide and formulas to Excel (.xlsx).",
      },
    ],
    workflow: [
      {
        step: "01",
        title: "Pick your paper & pen",
        description: "Choose Grid, Ruled, Dot, or Blank paper and enable Stylus-Only mode if using an iPad or tablet.",
      },
      {
        step: "02",
        title: "Work through the problem by hand",
        description: "Write out your derivation, free-body diagram, or proof step by step—just like on real paper.",
      },
      {
        step: "03",
        title: "Get guided feedback",
        description: "Run AI Vision analysis to receive digitized LaTeX formulas, error checks, and Socratic hints.",
      },
    ],
    scenario: {
      label: "Real-World Study Scenario",
      title: "Stuck halfway through an integration-by-parts derivation",
      description:
        "You sketch your u and dv choices on Grid paper and hit a dead end. PureLearn reads your strokes, confirms your first substitution is valid, and asks what happens if you reverse your choice of u to simplify the remaining integral.",
      outcome: "You finish the proof yourself and retain the pattern for exam day.",
    },
    specs: [
      { label: "Input", value: "Apple Pencil, Stylus, Touch & Mouse" },
      { label: "Paper Styles", value: "Blank, Ruled, Grid, Dots" },
      { label: "AI Analysis", value: "Handwriting → LaTeX + Socratic hints" },
      { label: "Persistence", value: "Auto-saved to cloud + Excel export" },
    ],
  },

  "inchat-commands": {
    slug: "inchat-commands",
    badge: "Keyboard Flow",
    category: "Zero Context Switch",
    title: "In-Chat '@' Commands",
    headline: "Generate quizzes, flashcards, and audio without leaving your chat.",
    summary:
      "Stay in flow. Type @ inside any study conversation to open the instant action palette with keyboard navigation and Tab autocomplete. Dispatch technical quizzes, active-recall flashcards, or spoken audio notes directly from the material you are discussing.",
    ctaLabel: "Try '@' Commands in Chat",
    appRoute: "/app",
    highlights: [
      {
        title: "@quiz — Grounded Technical Quizzes",
        description:
          "Instantly launch multi-step technical problems, code traces, and calculations sampled across your entire document.",
      },
      {
        title: "@flashcards — Precision Recall Decks",
        description:
          "Synthesize clean Q&A flashcard sets from the active material and save them straight to your Spaced Repetition library.",
      },
      {
        title: "@audio — Spoken Study Breakdown",
        description:
          "Convert the current topic and chat context into an on-demand spoken explanation without switching tabs.",
      },
      {
        title: "@all — Full Study Kit in One Keystroke",
        description:
          "Generate a quiz, flashcard deck, and audio walkthrough simultaneously with Tab autocomplete and Enter.",
      },
    ],
    workflow: [
      {
        step: "01",
        title: "Type @ in the chat box",
        description: "The command palette appears immediately above your input with all available actions.",
      },
      {
        step: "02",
        title: "Autocomplete with Tab or Arrows",
        description: "Highlight @quiz, @flashcards, @audio, or @all using arrow keys and press Tab or Enter.",
      },
      {
        step: "03",
        title: "Study directly inline",
        description: "Interactive quiz cards, flashcards, and audio players render right inside your conversation.",
      },
    ],
    scenario: {
      label: "Real-World Study Scenario",
      title: "Wrapping up a 20-minute tutoring session on graph algorithms",
      description:
        "Right after clarifying Dijkstra's algorithm in chat, you type @quiz and press Enter. PureLearn immediately tests you on edge relaxation and priority queue complexity using the exact graph notes in your workspace.",
      outcome: "Zero menu hunting—you move from explanation to active testing in under 2 seconds.",
    },
    specs: [
      { label: "Commands", value: "@quiz, @flashcards, @audio, @all" },
      { label: "Shortcuts", value: "↑/↓ navigate · Tab complete · Enter run" },
      { label: "Global Search", value: "Cmd/Ctrl + K to jump to any material" },
      { label: "Voice Support", value: "Works alongside hands-free voice prompts" },
    ],
  },

  "cognitive-modes": {
    slug: "cognitive-modes",
    badge: "Neuro-Inclusive",
    category: "Cognitive Diversity",
    title: "Cognitive Diversity Modes",
    headline: "An interface that adapts to how your brain reads and focuses.",
    summary:
      "Cognitive friction shouldn't stand between you and complex ideas. Switch reading profiles in one click from the top bar to enable ADHD Bionic anchor fixation, Dyslexia-friendly spacing and typography, or Low-Light sensory comfort across every note and chat.",
    ctaLabel: "Customize Your Reading Profile",
    appRoute: "/app/settings",
    highlights: [
      {
        title: "Bionic Reading (ADHD Focus)",
        description:
          "Emphasizes initial word anchors to guide saccadic eye movement, helping you stay locked onto dense technical paragraphs.",
      },
      {
        title: "Dyslexia Support Mode",
        description:
          "Increases letter spacing, word spacing, and line height with high-legibility typography to reduce visual crowding.",
      },
      {
        title: "Light, Dark & Low-Light Themes",
        description:
          "Three carefully calibrated surface palettes designed to prevent glare and eye strain during late-night study sessions.",
      },
      {
        title: "Global Persistence",
        description:
          "Set your preferred cognitive profile once from the header or Settings—it applies consistently across Dashboard, Library, Notes, and Documents.",
      },
    ],
    workflow: [
      {
        step: "01",
        title: "Open Cognitive Profiles",
        description: "Click the glasses icon in the top header bar from any workspace page.",
      },
      {
        step: "02",
        title: "Select your reading mode",
        description: "Switch instantly between Standard, Bionic Reading (ADHD), and Dyslexia Support.",
      },
      {
        step: "03",
        title: "Study with reduced friction",
        description: "Every AI explanation, document summary, and quiz adapts immediately without reloading.",
      },
    ],
    scenario: {
      label: "Real-World Study Scenario",
      title: "Reading a dense 15-page research paper late in the evening",
      description:
        "You switch to Low-Light theme and enable Bionic Reading from the header. Paragraphs become effortless to scan, and your focus stays on understanding the methodology instead of fighting wall-of-text fatigue.",
      outcome: "Longer, calmer study sessions with measurably better comprehension.",
    },
    specs: [
      { label: "Reading Modes", value: "Standard, Bionic (ADHD), Dyslexia" },
      { label: "Visual Themes", value: "Light, Dark, Low-Light" },
      { label: "Switch Speed", value: "Instant, zero page reload" },
      { label: "Scope", value: "Chats, summaries, notes & quizzes" },
    ],
  },

  "katex-stem": {
    slug: "katex-stem",
    badge: "STEM Precision",
    category: "LaTeX Rendering",
    title: "KaTeX STEM Formatting",
    headline: "Publication-grade math equations and syntax-highlighted code everywhere.",
    summary:
      "Stop squinting at broken ASCII formulas. PureLearn renders inline and display LaTeX natively with KaTeX alongside clean, copyable code blocks—across Socratic chats, uploaded study notes, flashcards, and technical quizzes.",
    ctaLabel: "Open STEM Workspace",
    appRoute: "/app",
    highlights: [
      {
        title: "Native Inline & Display KaTeX",
        description:
          "Crisp rendering for integrals, matrices, Maxwell's equations, summations, Greek symbols, and multi-line derivations.",
      },
      {
        title: "Unbreakable Copy & Export",
        description:
          "Cleanly structured markdown and formula blocks stay intact when saved to your Notes or exported to Excel.",
      },
      {
        title: "Code Blocks & Trace Walkthroughs",
        description:
          "First-class formatting for Python, C++, TypeScript, SQL, and pseudocode with clear step-by-step execution traces.",
      },
      {
        title: "Consistent Across Every Modality",
        description:
          "Whether you're reading a chat reply, flipping a flashcard, or answering a quiz option, formulas render with identical precision.",
      },
    ],
    workflow: [
      {
        step: "01",
        title: "Ask any STEM or coding question",
        description: "Paste an equation, upload lecture slides, or dictate a math problem by voice.",
      },
      {
        step: "02",
        title: "Read structured derivations",
        description: "PureLearn formats every variable, governing equation, and code snippet cleanly with KaTeX.",
      },
      {
        step: "03",
        title: "Save to Notes or test yourself",
        description: "Keep derivations in your notebook or generate formula-backed technical quizzes.",
      },
    ],
    scenario: {
      label: "Real-World Study Scenario",
      title: "Deriving eigenvalues and checking a NumPy implementation",
      description:
        "You ask PureLearn to connect the characteristic polynomial det(A − λI) = 0 to a Python script. Both the matrix algebra and the code walkthrough render cleanly side-by-side.",
      outcome: "Clear mathematical notation with zero formatting glitches.",
    },
    specs: [
      { label: "Math Engine", value: "KaTeX (inline $...$ & block $$...$$)" },
      { label: "Code Support", value: "Syntax-formatted multi-language blocks" },
      { label: "Coverage", value: "Chat, Documents, Notes, Quizzes & Cards" },
      { label: "Performance", value: "Code-split lazy KaTeX bundle" },
    ],
  },

  "habit-streaks": {
    slug: "habit-streaks",
    badge: "Habit Loops",
    category: "Gamification & Hick's Law",
    title: "Daily Streaks & Hick's Law",
    headline: "Build steady study momentum without noisy gamification.",
    summary:
      "Consistency beats cramming. PureLearn pairs timezone-aware daily streaks, XP milestones, and clean analytics with a Hick's Law interface that keeps your next best study action obvious and distraction-free.",
    ctaLabel: "View Your Analytics & Streaks",
    appRoute: "/app/analytics",
    highlights: [
      {
        title: "Timezone-Aware Daily Streaks",
        description:
          "Accurate day-to-day streak tracking that rewards showing up for even a quick 5-minute flashcard or quiz session.",
      },
      {
        title: "XP & Milestone Badges",
        description:
          "Earn XP for completed quizzes, flashcard sessions, and study notes, unlocking clean achievement badges along the way.",
      },
      {
        title: "Hick's Law Minimal UX",
        description:
          "Reduced decision fatigue: clear next-step suggestions instead of cluttered dashboards, so you start studying faster.",
      },
      {
        title: "Personal Progress Analytics",
        description:
          "Track study activity, quiz mastery, and confidence calibration over time in your personal Analytics view.",
      },
    ],
    workflow: [
      {
        step: "01",
        title: "Complete any study action",
        description: "Ask a Socratic question, finish a material quiz, or review a flashcard deck.",
      },
      {
        step: "02",
        title: "Extend your streak & earn XP",
        description: "Your daily streak increments automatically and updates your progress badges.",
      },
      {
        step: "03",
        title: "Review your momentum",
        description: "Inspect your weekly consistency and subject mastery inside Analytics.",
      },
    ],
    scenario: {
      label: "Real-World Study Scenario",
      title: "Preparing steadily across a 3-week exam period",
      description:
        "Instead of pulling an all-nighter, you complete one 10-minute quiz or flashcard review each day. Your streak and mastery trend make daily progress tangible.",
      outcome: "Higher long-term retention with far less pre-exam stress.",
    },
    specs: [
      { label: "Tracking", value: "Timezone-aware daily study streak" },
      { label: "Rewards", value: "XP progression & achievement badges" },
      { label: "Design Principle", value: "Hick's Law low-friction workflow" },
      { label: "Insights", value: "Personal Analytics & confidence logs" },
    ],
  },

  "spaced-flashcards": {
    slug: "spaced-flashcards",
    badge: "Active Recall",
    category: "Memory Retention",
    title: "Spaced Repetition Decks",
    headline: "Auto-generated flashcards that lock concepts into long-term memory.",
    summary:
      "Every document you upload can automatically synthesize a precision Q&A flashcard deck in the background. Flip cards interactively, add or edit cards anytime, and export entire decks to Excel (.xlsx) for offline review.",
    ctaLabel: "Open Flashcard Decks",
    appRoute: "/app/flashcards",
    highlights: [
      {
        title: "Automatic Deck Synthesis",
        description:
          "Upload a PDF, slide deck, or link and PureLearn generates key-point Q&A flashcards in the background—no manual card typing.",
      },
      {
        title: "Interactive Active-Recall Flip UI",
        description:
          "Clean keyboard-friendly card flipping with KaTeX formula support and difficulty self-assessment.",
      },
      {
        title: "Document-Synced & Custom Decks",
        description:
          "Study flashcards directly inside a document's Flashcards tab or manage all decks together in the dedicated Flashcards hub.",
      },
      {
        title: "One-Click Excel (.xlsx) Export",
        description:
          "Export any flashcard deck as a structured Excel spreadsheet with Question, Answer, Deck, and Subject columns.",
      },
    ],
    workflow: [
      {
        step: "01",
        title: "Upload material or type @flashcards",
        description: "PureLearn extracts core definitions, theorems, and questions into a ready-to-study deck.",
      },
      {
        step: "02",
        title: "Practice active recall",
        description: "Test yourself before revealing each answer and focus extra reps on cards marked Hard.",
      },
      {
        step: "03",
        title: "Edit or export anytime",
        description: "Refine cards, add your own questions, or download the deck as an Excel workbook.",
      },
    ],
    scenario: {
      label: "Real-World Study Scenario",
      title: "Memorizing organic chemistry reactions & neuroscience terms",
      description:
        "You upload your lecture notes and within seconds a 20-card deck is ready in Flashcards. You run through a 5-minute active recall session before bed and export the deck to Excel for your study group.",
      outcome: "Faster recall on exams without spending hours manually making cards.",
    },
    specs: [
      { label: "Generation", value: "Automatic on upload + @flashcards" },
      { label: "Formatting", value: "Markdown & KaTeX equation support" },
      { label: "Management", value: "Create, edit, delete & study per deck" },
      { label: "Export", value: "Styled Excel (.xlsx) workbook" },
    ],
  },
};

export const FEATURE_DETAIL_LIST: FeatureDetail[] = [
  FEATURE_DETAILS["socratic-audio"],
  FEATURE_DETAILS["tablet-scratchpad"],
  FEATURE_DETAILS["inchat-commands"],
  FEATURE_DETAILS["cognitive-modes"],
  FEATURE_DETAILS["katex-stem"],
  FEATURE_DETAILS["habit-streaks"],
  FEATURE_DETAILS["spaced-flashcards"],
];
