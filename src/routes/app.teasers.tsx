import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect, useRef } from "react";
import { AppShell } from "@/components/app-shell";
import { Card } from "@/components/ui-kit";
import {
  CheckCircle2,
  ChevronRight,
  RefreshCw,
  Timer,
  Play,
  Eye,
  BookmarkPlus,
  Target,
  AlertCircle,
} from "lucide-react";
import { triggerCelebration, unlockBadge } from "@/lib/celebration";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";

export const Route = createFileRoute("/app/teasers")({
  head: () => ({ meta: [{ title: "Study Break Games — tutor.vigilance.rw" }] }),
  component: BrainTeasersPage,
});

const mockRiddles = [
  {
    id: 1,
    subject: "Mathematics",
    question:
      "I am a vector space element. When multiplied by a transformation matrix A, my direction remains unchanged, only my length is scaled. What am I?",
    answer: "eigenvector",
    hints: "Av = λv. Think about eigenvalues.",
  },
  {
    id: 2,
    subject: "Neural Networks",
    question:
      "I am the calculus rule used in backpropagation to compute composite partial derivatives layer-by-layer. What am I?",
    answer: "chain rule",
    hints: "dy/dx = (dy/du) * (du/dx).",
  },
  {
    id: 3,
    subject: "Physics",
    question:
      "I am the law stating that current through a conductor is directly proportional to voltage and inversely proportional to resistance. What am I?",
    answer: "ohm's law",
    hints: "V = IR.",
  },
  {
    id: 4,
    subject: "Computer Science",
    question:
      "I am the algorithmic notation describing the worst-case execution time or space limits of a function. What am I?",
    answer: "big-o",
    hints: "For example, O(N log N) or O(1).",
  },
];

const mockScrambleWords = [
  { word: "ADVENTURE", hint: "An unusual and exciting, typically hazardous, experience or activity." },
  { word: "BEAUTIFUL", hint: "Pleasing the senses or mind aesthetically." },
  { word: "CURIOSITY", hint: "A strong desire to know or learn something." },
  { word: "DETERMINED", hint: "Having made a firm decision and being resolved not to change it." },
  { word: "ELEGANT", hint: "Graceful and stylish in appearance or behavior." },
  { word: "FREEDOM", hint: "The power or right to act, speak, or think as one wants." },
  { word: "GENEROUS", hint: "Showing a readiness to give more of something than is strictly necessary." },
  { word: "HARMONY", hint: "The state of being in agreement or concord." },
  { word: "IMAGINE", hint: "Form a mental image or concept of." },
  { word: "JOURNEY", hint: "An act of traveling from one place to another." },
  { word: "KNOWLEDGE", hint: "Facts, information, and skills acquired through experience or education." },
  { word: "LAUGHTER", hint: "The action or sound of laughing." },
  { word: "MYSTERY", hint: "Something that is difficult or impossible to understand or explain." },
  { word: "NATURE", hint: "The phenomena of the physical world collectively, including plants, animals, the landscape." },
  { word: "OPTIMISM", hint: "Hopefulness and confidence about the future or the success of something." },
  { word: "PEACEFUL", hint: "Free from disturbance; tranquil." },
  { word: "QUIETNESS", hint: "The state of being quiet; calmness or silence." },
  { word: "RESILIENCE", hint: "The capacity to recover quickly from difficulties; toughness." },
  { word: "SINCERE", hint: "Free from pretense or deceit; proceeding from genuine feelings." },
  { word: "TRANQUIL", hint: "Free from disturbance; calm." },
  { word: "UNIQUE", hint: "Being the only one of its kind; unlike anything else." },
  { word: "VICTORY", hint: "An act of defeating an enemy or opponent in a battle, game, or other competition." },
  { word: "WISDOM", hint: "The quality of having experience, knowledge, and good judgment." },
  { word: "XENIAL", hint: "Hospitable, especially to visiting strangers or foreigners." },
  { word: "YOUTHFUL", hint: "Having the vitality or freshness of youth." },
  { word: "ZEALOUS", hint: "Having or showing zeal; passionate and devoted." }
];

const MEMORY_SYMBOLS = ["Ω", "Δ", "Ψ", "Σ", "π", "λ"];
// Refined, low-saturation studio tones so the sensory canvas feels calm and cohesive
const BUBBLE_COLORS = [
  "color-mix(in oklab, var(--foreground) 10%, var(--card))",
  "color-mix(in oklab, var(--primary) 16%, var(--card))",
  "color-mix(in oklab, var(--foreground) 14%, var(--card))",
  "color-mix(in oklab, var(--primary) 24%, var(--card))",
  "color-mix(in oklab, var(--muted-foreground) 22%, var(--card))",
];

function BrainTeasersPage() {
  const navigate = useNavigate();

  // Auth Guard
  useEffect(() => {
    const checkAuth = async () => {
      const { data } = await supabase.auth.getSession();
      if (!data.session) {
        navigate({ to: "/auth/sign-in" as any });
      }
    };
    checkAuth();
  }, [navigate]);

  // Tab state
  const [activeTab, setActiveTab] = useState<"riddles" | "memory" | "bubbles" | "reflex" | "scramble" | "breathing">("riddles");

  // Scholar Achievements metrics
  const [xp, setXp] = useState(() => Number(localStorage.getItem("student_xp") || "0"));
  const [streak, setStreak] = useState(() => Number(localStorage.getItem("riddle_streak") || "0"));

  // ── 1. Riddles State
  const [activeIdx, setActiveIdx] = useState(0);
  const [userInput, setUserInput] = useState("");
  const [feedback, setFeedback] = useState<"idle" | "correct" | "incorrect">("idle");
  const [solvedIds, setSolvedIds] = useState<number[]>([]);
  const [showHint, setShowHint] = useState(false);

  const currentRiddle = mockRiddles[activeIdx];
  const isAlreadySolved = solvedIds.includes(currentRiddle.id);

  // ── 2. Memory Match State
  const [cards, setCards] = useState<Array<{ id: number; symbol: string; flipped: boolean; matched: boolean }>>([]);
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [memoryXpAwarded, setMemoryXpAwarded] = useState(false);

  // ── 3. Bubbles State
  const [bubbles, setBubbles] = useState<Array<{ id: number; x: number; y: number; size: number; color: string; scale: number }>>([]);
  const [poppedCount, setPoppedCount] = useState(0);

  // ── 4. Reflex Target State
  const [isPlayingReflex, setIsPlayingReflex] = useState(false);
  const [reflexScore, setReflexScore] = useState(0);
  const [reflexHighScore, setReflexHighScore] = useState(() => Number(localStorage.getItem("reflex_high_score") || "0"));
  const [reflexTimeLeft, setReflexTimeLeft] = useState(0);
  const [targetPos, setTargetPos] = useState({ x: 50, y: 50, size: 45 });
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // ── 5. Word Scramble State
  const [scrambleIdx, setScrambleIdx] = useState(() => Math.floor(Math.random() * mockScrambleWords.length));
  const [scrambledWord, setScrambledWord] = useState("");
  const [scrambleGuess, setScrambleGuess] = useState("");
  const [scrambleHintVisible, setScrambleHintVisible] = useState(false);
  const [scrambleFeedback, setScrambleFeedback] = useState<"idle" | "correct" | "incorrect">("idle");
  const [solvedScramblesCount, setSolvedScramblesCount] = useState(0);

  const currentScramble = mockScrambleWords[scrambleIdx];

  // ── 6. Breathing State
  const [breathingState, setBreathingState] = useState<"inhale" | "hold" | "exhale">("inhale");
  const [breathingCycle, setBreathingCycle] = useState(1);

  // Breathing Box cycle animation effect
  useEffect(() => {
    if (activeTab !== "breathing") return;
    
    let timer: NodeJS.Timeout;
    if (breathingState === "inhale") {
      timer = setTimeout(() => setBreathingState("hold"), 4000);
    } else if (breathingState === "hold") {
      timer = setTimeout(() => setBreathingState("exhale"), 4000);
    } else {
      timer = setTimeout(() => {
        setBreathingState("inhale");
        setBreathingCycle((c) => c + 1);
        if (breathingCycle % 2 === 0) {
          addXp(10, `Completed breathing relaxation cycles`, "breathing_cycles_completed");
          toast.success("Breathing sequence completed! Scholar mind rested (+10 XP).");
        }
      }, 4000);
    }

    return () => clearTimeout(timer);
  }, [activeTab, breathingState, breathingCycle]);

  // Load XP & streak from Supabase student_profiles
  useEffect(() => {
    const fetchStudentProfile = async () => {
      try {
        const { data: u } = await supabase.auth.getUser();
        if (u?.user) {
          const { data: stdProf } = await supabase
            .from("student_profiles")
            .select("xp, streak")
            .eq("student_id", u.user.id)
            .maybeSingle();

          if (stdProf) {
            if (typeof stdProf.xp === "number") {
              setXp(stdProf.xp);
              localStorage.setItem("student_xp", String(stdProf.xp));
            }
            if (typeof stdProf.streak === "number" && stdProf.streak > 0) {
              setStreak(stdProf.streak);
              localStorage.setItem("riddle_streak", String(stdProf.streak));
            }
          }
        }
      } catch (err) {
      }
    };
    fetchStudentProfile();
  }, []);

  // Synchronize XP changes
  const addXp = (amount: number, detailsMsg: string, logAction: string) => {
    const newXp = xp + amount;
    setXp(newXp);
    localStorage.setItem("student_xp", String(newXp));

    // Log action & update XP in DB
    const logData = async () => {
      try {
        const { data: u } = await supabase.auth.getUser();
        if (u?.user) {
          await supabase.from("student_profiles").update({ xp: newXp }).eq("student_id", u.user.id);
          await supabase.from("user_logs").insert({
            user_id: u.user.id,
            action_type: logAction,
            details: detailsMsg,
          });
        }
      } catch { /* ignored */ }
    };
    logData();
  };

  // Riddle verify
  const handleVerify = (e: React.FormEvent) => {
    e.preventDefault();
    if (!userInput.trim()) return;

    const formattedAns = userInput.trim().toLowerCase();
    if (formattedAns === currentRiddle.answer) {
      setFeedback("correct");
      triggerCelebration({ particleCount: 65 });
      unlockBadge("quick_mind");
      if (!isAlreadySolved) {
        setSolvedIds((prev) => [...prev, currentRiddle.id]);
        const reward = streak > 0 ? 30 : 15;
        addXp(reward, `Solved riddle #${currentRiddle.id} awarding ${reward} XP`, "brain_teaser_solved");
        setStreak((prev) => prev + 1);
        localStorage.setItem("riddle_streak", String(streak + 1));
      }
    } else {
      setFeedback("incorrect");
      setStreak(0);
      localStorage.setItem("riddle_streak", "0");
      setTimeout(() => setFeedback("idle"), 2000);
    }
  };

  const handleNext = () => {
    setUserInput("");
    setFeedback("idle");
    setShowHint(false);
    setActiveIdx((prev) => (prev + 1) % mockRiddles.length);
  };

  // ── Memory Match initialization
  const initMemoryGame = () => {
    const deck = [...MEMORY_SYMBOLS, ...MEMORY_SYMBOLS]
      .map((symbol, index) => ({ id: index, symbol, flipped: false, matched: false }))
      .sort(() => Math.random() - 0.5);
    setCards(deck);
    setSelectedIndices([]);
    setMoves(0);
    setMemoryXpAwarded(false);
  };

  useEffect(() => {
    if (activeTab === "memory") {
      initMemoryGame();
    }
  }, [activeTab]);

  const handleCardClick = (idx: number) => {
    if (cards[idx].flipped || cards[idx].matched || selectedIndices.length >= 2) return;

    const newCards = [...cards];
    newCards[idx].flipped = true;
    setCards(newCards);

    const newSelections = [...selectedIndices, idx];
    setSelectedIndices(newSelections);

    if (newSelections.length === 2) {
      setMoves((prev) => prev + 1);
      const [firstIdx, secondIdx] = newSelections;
      if (cards[firstIdx].symbol === cards[secondIdx].symbol) {
        // Match found
        setTimeout(() => {
          setCards((prev) => {
            const next = [...prev];
            next[firstIdx].matched = true;
            next[secondIdx].matched = true;
            return next;
          });
          setSelectedIndices([]);
        }, 300);
      } else {
        // No match
        setTimeout(() => {
          setCards((prev) => {
            const next = [...prev];
            next[firstIdx].flipped = false;
            next[secondIdx].flipped = false;
            return next;
          });
          setSelectedIndices([]);
        }, 800);
      }
    }
  };

  // Check memory game win
  useEffect(() => {
    if (cards.length > 0 && cards.every((c) => c.matched) && !memoryXpAwarded) {
      setMemoryXpAwarded(true);
      addXp(25, `Won memory match game in ${moves} moves`, "memory_teaser_solved");
      toast.success("Brilliant! Memory cards cleared! +25 XP awarded.");
    }
  }, [cards]);

  // ── Bubbles Pop Sandbox initialization
  const spawnBubbles = () => {
    const items = Array.from({ length: 14 }).map((_, i) => ({
      id: Date.now() + i + Math.random(),
      x: 10 + Math.random() * 80,
      y: 15 + Math.random() * 70,
      size: 32 + Math.random() * 32,
      color: BUBBLE_COLORS[Math.floor(Math.random() * BUBBLE_COLORS.length)],
      scale: 1,
    }));
    setBubbles(items);
  };

  useEffect(() => {
    if (activeTab === "bubbles") {
      spawnBubbles();
    }
  }, [activeTab]);

  const handlePop = (id: number) => {
    setBubbles((prev) => prev.filter((b) => b.id !== id));
    setPoppedCount((prev) => prev + 1);

    if (poppedCount > 0 && poppedCount % 10 === 0) {
      addXp(5, `Popped ${poppedCount} sensory relaxer bubbles`, "sensory_bubbles_popped");
      toast.success("Mind refreshed! +5 XP awarded.");
    }

    // Spawn replacement bubble
    setTimeout(() => {
      setBubbles((prev) => [
        ...prev,
        {
          id: Date.now() + Math.random(),
          x: 10 + Math.random() * 80,
          y: 15 + Math.random() * 70,
          size: 32 + Math.random() * 32,
          color: BUBBLE_COLORS[Math.floor(Math.random() * BUBBLE_COLORS.length)],
          scale: 1,
        },
      ]);
    }, 400);
  };

  // ── Reflex Target game logic
  const moveReflexTarget = () => {
    setTargetPos({
      x: 5 + Math.random() * 85,
      y: 5 + Math.random() * 80,
      size: 30 + Math.random() * 25,
    });
  };

  const startReflexGame = () => {
    setIsPlayingReflex(true);
    setReflexScore(0);
    setReflexTimeLeft(15);
    moveReflexTarget();
  };

  useEffect(() => {
    if (isPlayingReflex && reflexTimeLeft > 0) {
      timerRef.current = setTimeout(() => {
        setReflexTimeLeft((prev) => prev - 1);
      }, 1000);
    } else if (reflexTimeLeft === 0 && isPlayingReflex) {
      setIsPlayingReflex(false);
      if (reflexScore > reflexHighScore) {
        setReflexHighScore(reflexScore);
        localStorage.setItem("reflex_high_score", String(reflexScore));
        toast.success(`New Personal Best reflex score: ${reflexScore}!`);
      }
      const xpReward = reflexScore >= 20 ? 30 : reflexScore >= 10 ? 15 : 5;
      addXp(xpReward, `Finished Click Chase reflex game with score ${reflexScore}`, "reflex_teaser_solved");
      toast.success(`Game over! Score: ${reflexScore} · +${xpReward} XP awarded.`);
    }

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [isPlayingReflex, reflexTimeLeft]);

  const handleTargetClick = () => {
    setReflexScore((prev) => prev + 1);
    moveReflexTarget();
  };

  // ── Word Scramble logic
  const scrambleWord = (word: string): string => {
    const arr = word.split("");
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    const res = arr.join("");
    return res === word ? scrambleWord(word) : res;
  };

  const initScrambleWord = (idx: number) => {
    const item = mockScrambleWords[idx] || mockScrambleWords[0];
    setScrambledWord(scrambleWord(item.word));
    setScrambleGuess("");
    setScrambleHintVisible(false);
    setScrambleFeedback("idle");
  };

  useEffect(() => {
    if (activeTab === "scramble") {
      initScrambleWord(scrambleIdx);
    }
  }, [activeTab, scrambleIdx]);

  const handleScrambleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!scrambleGuess.trim()) return;

    if (scrambleGuess.trim().toUpperCase() === currentScramble.word) {
      setScrambleFeedback("correct");
      setSolvedScramblesCount((prev) => prev + 1);
      addXp(15, `Solved scrambled word: ${currentScramble.word}`, "word_scramble_solved");
      toast.success("Correct! +15 XP Scholar score added.");
    } else {
      setScrambleFeedback("incorrect");
      setTimeout(() => setScrambleFeedback("idle"), 2000);
    }
  };

  const nextScrambleWord = () => {
    let nextIdx = Math.floor(Math.random() * mockScrambleWords.length);
    if (mockScrambleWords.length > 1 && nextIdx === scrambleIdx) {
      nextIdx = (scrambleIdx + 1) % mockScrambleWords.length;
    }
    setScrambleIdx(nextIdx);
  };

  const currentLevel = Math.floor(xp / 300) + 1;
  const levelProgressPct = Math.round(((xp % 300) / 300) * 100);
  const rankLabel =
    xp >= 900 ? "Grandmaster" : xp >= 600 ? "Senior Scholar" : xp >= 300 ? "Scholar" : "Apprentice";

  return (
    <AppShell title="Study Break">
      <div className="max-w-5xl mx-auto space-y-6 pb-12">
        {/* Clean Editorial Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              Study Break
            </h1>
            <p className="text-sm text-muted-foreground max-w-xl">
              Short cognitive resets designed to clear mental fatigue between deep study sessions.
            </p>
          </div>

          <div className="flex items-center gap-4 sm:min-w-[200px]">
            <div className="flex-1 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-foreground">Level {currentLevel}</span>
                <span className="font-mono tabular-nums text-muted-foreground">{xp} XP</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full rounded-full bg-foreground transition-all duration-500"
                  style={{ width: `${levelProgressPct}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Minimal Underline Tab Navigation (consistent with Document & Notes pages) */}
        <div className="flex items-center gap-1 border-b border-border overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {[
            { id: "riddles", label: "Riddles" },
            { id: "memory", label: "Memory" },
            { id: "bubbles", label: "Bubble Wrap" },
            { id: "reflex", label: "Reflex" },
            { id: "scramble", label: "Word Scramble" },
            { id: "breathing", label: "Breathing" },
          ].map((t) => {
            const isActive = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id as any)}
                className={`relative px-3.5 py-2.5 text-sm font-medium whitespace-nowrap shrink-0 transition cursor-pointer ${
                  isActive
                    ? "text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {t.label}
                {isActive && (
                  <span className="absolute inset-x-2 -bottom-px h-[1.5px] bg-foreground" />
                )}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          {/* Main Activity Surface */}
          <div className="lg:col-span-8">

            {/* 1. Riddles */}
            {activeTab === "riddles" && (
              <Card className="p-6 sm:p-8 flex flex-col justify-between min-h-[420px]">
                <div className="flex items-center justify-between gap-2 pb-4 border-b border-border/60">
                  <span className="text-xs font-medium text-muted-foreground">
                    {currentRiddle.subject}
                  </span>
                  <span className="text-xs font-mono tabular-nums text-muted-foreground">
                    {activeIdx + 1} / {mockRiddles.length}
                  </span>
                </div>

                <div className="my-8 space-y-3">
                  <p className="text-lg sm:text-xl font-medium text-foreground leading-relaxed tracking-tight select-text">
                    {currentRiddle.question}
                  </p>
                </div>

                <div className="space-y-4 mt-auto">
                  {feedback === "correct" && (
                    <div className="flex items-center justify-between gap-3 rounded-lg border border-emerald-500/25 bg-emerald-500/5 px-3.5 py-2.5 text-xs text-emerald-600 dark:text-emerald-400">
                      <div className="flex items-center gap-2 font-medium">
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        <span>Correct — {currentRiddle.answer}.</span>
                      </div>
                      <span className="font-mono tabular-nums text-[11px] font-medium shrink-0">
                        +{streak > 1 ? 30 : 15} XP
                      </span>
                    </div>
                  )}

                  {feedback === "incorrect" && (
                    <div className="flex items-center gap-2 rounded-lg border border-destructive/25 bg-destructive/5 px-3.5 py-2.5 text-xs font-medium text-destructive">
                      <AlertCircle className="h-4 w-4 shrink-0" />
                      <span>Not quite. Try another answer or reveal the hint below.</span>
                    </div>
                  )}

                  {feedback !== "correct" ? (
                    <form onSubmit={handleVerify} className="flex items-center gap-2">
                      <input
                        type="text"
                        placeholder="Type your answer…"
                        value={userInput}
                        onChange={(e) => setUserInput(e.target.value)}
                        className="flex-1 rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/70 focus:border-foreground/40 focus:outline-none transition"
                      />
                      <button
                        type="submit"
                        className="rounded-full bg-primary text-primary-foreground px-5 py-2.5 text-xs font-semibold hover:opacity-90 transition cursor-pointer shrink-0"
                      >
                        Check
                      </button>
                    </form>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const { data: u } = await supabase.auth.getUser();
                            if (u?.user) {
                              await supabase.from("notes").insert({
                                student_id: u.user.id,
                                title: `Riddle: ${currentRiddle.answer.toUpperCase()}`,
                                subject: currentRiddle.subject,
                                content: `# Concept: ${currentRiddle.answer.toUpperCase()}\n\n**Subject:** ${currentRiddle.subject}\n\n**Riddle Question:**\n> "${currentRiddle.question}"\n\n**Key Formula / Hint:**\n${currentRiddle.hints}\n\n*Saved from PureLearn Study Break.*`,
                                is_ai_generated: false,
                              });
                              unlockBadge("knowledge_investor");
                              toast.success("Concept saved to Notes!");
                            }
                          } catch {
                            toast.error("Could not save to notes.");
                          }
                        }}
                        className="inline-flex items-center justify-center gap-1.5 rounded-full border border-border bg-background px-4 py-2 text-xs font-medium text-foreground hover:bg-muted transition cursor-pointer"
                      >
                        <BookmarkPlus className="h-3.5 w-3.5 text-muted-foreground" />
                        Save to Notes
                      </button>
                      <button
                        type="button"
                        onClick={handleNext}
                        className="inline-flex items-center justify-center gap-1.5 rounded-full bg-primary text-primary-foreground px-5 py-2 text-xs font-semibold hover:opacity-90 transition cursor-pointer"
                      >
                        Next Riddle
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}

                  <div className="pt-1">
                    {showHint ? (
                      <p className="text-xs text-muted-foreground bg-muted/40 border border-border/60 px-3.5 py-2.5 rounded-lg leading-relaxed">
                        <span className="font-medium text-foreground">Hint:</span> {currentRiddle.hints}
                      </p>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setShowHint(true)}
                        className="text-xs font-medium text-muted-foreground hover:text-foreground transition cursor-pointer"
                      >
                        Show hint
                      </button>
                    )}
                  </div>
                </div>
              </Card>
            )}

            {/* 2. Memory Match */}
            {activeTab === "memory" && (
              <Card className="p-6 sm:p-8 flex flex-col justify-between min-h-[420px]">
                <div className="flex items-center justify-between gap-3 pb-4 border-b border-border/60">
                  <div>
                    <h2 className="text-sm font-semibold text-foreground">Symbol Match</h2>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Pair matching Greek symbols to clear the board.
                    </p>
                  </div>
                  <div className="flex items-center gap-4 text-xs shrink-0">
                    <span className="font-mono tabular-nums text-muted-foreground">
                      Moves: <strong className="text-foreground font-medium">{moves}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={initMemoryGame}
                      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted transition cursor-pointer"
                    >
                      <RefreshCw className="h-3 w-3" />
                      Reset
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-3 my-8 max-w-[300px] mx-auto w-full">
                  {cards.map((card, idx) => {
                    const isFlipped = card.flipped || card.matched;
                    return (
                      <button
                        key={card.id}
                        type="button"
                        onClick={() => handleCardClick(idx)}
                        className="aspect-[4/5] w-full perspective-1000 cursor-pointer focus:outline-none"
                        aria-label={isFlipped ? `Symbol ${card.symbol}` : "Hidden card"}
                      >
                        <div
                          className="relative w-full h-full transition-transform duration-300"
                          style={{
                            transform: isFlipped ? "rotateY(180deg)" : "rotateY(0deg)",
                            transformStyle: "preserve-3d",
                          }}
                        >
                          <div
                            className="absolute inset-0 rounded-lg border border-border bg-muted/40 hover:bg-muted/70 hover:border-foreground/25 flex items-center justify-center transition-colors"
                            style={{ backfaceVisibility: "hidden" }}
                          >
                            <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/35" />
                          </div>
                          <div
                            className={`absolute inset-0 rounded-lg border flex items-center justify-center text-xl font-medium rotate-y-180 ${
                              card.matched
                                ? "border-border/60 bg-muted/25 text-muted-foreground"
                                : "border-foreground/25 bg-card text-foreground"
                            }`}
                            style={{ backfaceVisibility: "hidden" }}
                          >
                            {card.symbol}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {cards.length > 0 && cards.every((c) => c.matched) ? (
                  <div className="flex items-center justify-between rounded-lg border border-emerald-500/25 bg-emerald-500/5 px-3.5 py-2.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    <span className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4" />
                      Board cleared in {moves} moves.
                    </span>
                    <span className="font-mono tabular-nums">+25 XP</span>
                  </div>
                ) : (
                  <p className="text-center text-xs text-muted-foreground">
                    Short visual memory resets help consolidate recall between chapters.
                  </p>
                )}
              </Card>
            )}

            {/* 3. Bubble Wrap */}
            {activeTab === "bubbles" && (
              <Card className="p-6 sm:p-8 flex flex-col justify-between min-h-[420px]">
                <div className="flex items-center justify-between gap-3 pb-4 border-b border-border/60">
                  <div>
                    <h2 className="text-sm font-semibold text-foreground">Bubble Wrap</h2>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Tap or glide across bubbles to clear them.
                    </p>
                  </div>
                  <div className="flex items-center gap-4 text-xs shrink-0">
                    <span className="font-mono tabular-nums text-muted-foreground">
                      Popped: <strong className="text-foreground font-medium">{poppedCount}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={spawnBubbles}
                      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted transition cursor-pointer"
                    >
                      <RefreshCw className="h-3 w-3" />
                      Refill
                    </button>
                  </div>
                </div>

                <div className="flex-1 min-h-[280px] my-5 rounded-xl border border-border bg-muted/20 relative overflow-hidden cursor-crosshair">
                  {bubbles.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => handlePop(b.id)}
                      onMouseEnter={() => handlePop(b.id)}
                      aria-label="Pop bubble"
                      className="absolute rounded-full border border-border/80 transition-transform duration-200 hover:scale-95 active:scale-75 cursor-pointer shadow-xs"
                      style={{
                        left: `${b.x}%`,
                        top: `${b.y}%`,
                        width: `${b.size}px`,
                        height: `${b.size}px`,
                        backgroundColor: b.color,
                      }}
                    >
                      <span className="block w-1.5 h-1.5 bg-background/60 rounded-full absolute top-2 left-2" />
                    </button>
                  ))}
                  {bubbles.length === 0 && (
                    <div className="absolute inset-0 flex items-center justify-center text-xs text-muted-foreground">
                      Refilling canvas…
                    </div>
                  )}
                </div>

                <p className="text-center text-xs text-muted-foreground">
                  +5 XP awarded for every 10 bubbles cleared.
                </p>
              </Card>
            )}

            {/* 4. Click Reflex */}
            {activeTab === "reflex" && (
              <Card className="p-6 sm:p-8 flex flex-col justify-between min-h-[420px]">
                <div className="flex items-center justify-between gap-3 pb-4 border-b border-border/60">
                  <div>
                    <h2 className="text-sm font-semibold text-foreground">Click Reflex</h2>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      15-second reaction speed drill.
                    </p>
                  </div>
                  <div className="flex items-center gap-4 text-xs font-mono tabular-nums text-muted-foreground shrink-0">
                    <span>
                      Best: <strong className="text-foreground font-medium">{reflexHighScore}</strong>
                    </span>
                    <span>
                      Hits: <strong className="text-foreground font-medium">{reflexScore}</strong>
                    </span>
                  </div>
                </div>

                {isPlayingReflex ? (
                  <div className="flex-1 min-h-[280px] my-5 rounded-xl border border-border bg-muted/20 relative overflow-hidden">
                    <div className="absolute top-3 right-3 bg-card border border-border px-2.5 py-1 rounded-md text-xs font-mono tabular-nums font-medium text-foreground flex items-center gap-1.5">
                      <Timer className="h-3.5 w-3.5 text-muted-foreground" />
                      {reflexTimeLeft}s
                    </div>

                    <button
                      type="button"
                      onClick={handleTargetClick}
                      aria-label="Hit target"
                      className="absolute rounded-full bg-primary hover:opacity-90 text-primary-foreground flex items-center justify-center shadow-sm active:scale-90 transition-transform select-none cursor-pointer"
                      style={{
                        left: `${targetPos.x}%`,
                        top: `${targetPos.y}%`,
                        width: `${targetPos.size}px`,
                        height: `${targetPos.size}px`,
                      }}
                    >
                      <Target className="w-4 h-4 stroke-[2]" />
                    </button>
                  </div>
                ) : (
                  <div className="flex-1 min-h-[280px] my-5 rounded-xl border border-border bg-muted/20 flex flex-col items-center justify-center text-center p-6 gap-3">
                    <h3 className="text-sm font-semibold text-foreground">15-Second Reaction Drill</h3>
                    <p className="text-xs text-muted-foreground max-w-sm leading-relaxed">
                      Click each target as quickly as it appears. Score 10+ for +15 XP, or 20+ for +30 XP.
                    </p>
                    <button
                      type="button"
                      onClick={startReflexGame}
                      className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-primary text-primary-foreground px-5 py-2 text-xs font-semibold hover:opacity-90 transition cursor-pointer"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      Start Drill
                    </button>
                  </div>
                )}

                <p className="text-center text-xs text-muted-foreground">
                  Quick motor resets sharpen attention before returning to problem sets.
                </p>
              </Card>
            )}

            {/* 5. Word Scramble */}
            {activeTab === "scramble" && (
              <Card className="p-6 sm:p-8 flex flex-col justify-between min-h-[420px]">
                <div className="flex items-center justify-between gap-3 pb-4 border-b border-border/60">
                  <div>
                    <h2 className="text-sm font-semibold text-foreground">Word Scramble</h2>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Rearrange the tiles into the original word.
                    </p>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-muted-foreground">
                    Solved: <strong className="text-foreground font-medium">{solvedScramblesCount}</strong>
                  </span>
                </div>

                <div className="my-8 flex-1 flex flex-col items-center justify-center space-y-6">
                  {/* Individual crisp letter tiles */}
                  <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
                    {scrambledWord.split("").map((letter, idx) => (
                      <span
                        key={`${letter}-${idx}`}
                        className="inline-flex h-10 w-9 sm:h-11 sm:w-10 items-center justify-center rounded-lg border border-border bg-muted/35 font-mono text-base sm:text-lg font-semibold text-foreground select-none"
                      >
                        {letter}
                      </span>
                    ))}
                  </div>

                  <div className="max-w-sm w-full space-y-3">
                    {scrambleFeedback === "correct" && (
                      <div className="flex items-center justify-between rounded-lg border border-emerald-500/25 bg-emerald-500/5 px-3.5 py-2.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                        <span className="flex items-center gap-2">
                          <CheckCircle2 className="h-4 w-4" />
                          Correct — {currentScramble.word.toLowerCase()}.
                        </span>
                        <span className="font-mono tabular-nums">+15 XP</span>
                      </div>
                    )}
                    {scrambleFeedback === "incorrect" && (
                      <div className="flex items-center gap-2 rounded-lg border border-destructive/25 bg-destructive/5 px-3.5 py-2.5 text-xs font-medium text-destructive">
                        <AlertCircle className="h-4 w-4 shrink-0" />
                        <span>Not a match. Try again or view the definition.</span>
                      </div>
                    )}

                    {scrambleFeedback !== "correct" ? (
                      <form onSubmit={handleScrambleSubmit} className="flex gap-2">
                        <input
                          type="text"
                          placeholder="Type the word…"
                          value={scrambleGuess}
                          onChange={(e) => setScrambleGuess(e.target.value)}
                          className="flex-1 rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/70 focus:border-foreground/40 focus:outline-none transition uppercase"
                          autoFocus
                        />
                        <button
                          type="submit"
                          className="rounded-full bg-primary text-primary-foreground px-5 py-2.5 text-xs font-semibold hover:opacity-90 transition shrink-0 cursor-pointer"
                        >
                          Check
                        </button>
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={nextScrambleWord}
                        className="w-full inline-flex items-center justify-center gap-1.5 rounded-full bg-primary text-primary-foreground py-2.5 text-xs font-semibold hover:opacity-90 transition cursor-pointer"
                      >
                        Next Word
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    )}

                    <div className="pt-1 text-center">
                      {scrambleHintVisible ? (
                        <p className="text-left text-xs text-muted-foreground bg-muted/40 border border-border/60 px-3.5 py-2.5 rounded-lg leading-relaxed">
                          <span className="font-medium text-foreground">Definition:</span> {currentScramble.hint}
                        </p>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setScrambleHintVisible(true)}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Show definition
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <p className="text-center text-xs text-muted-foreground">
                  Light lexical puzzles keep verbal recall sharp without draining focus.
                </p>
              </Card>
            )}

            {/* 6. Breathing Box */}
            {activeTab === "breathing" && (
              <Card className="p-6 sm:p-8 flex flex-col justify-between min-h-[420px]">
                <div className="flex items-center justify-between gap-3 pb-4 border-b border-border/60">
                  <div>
                    <h2 className="text-sm font-semibold text-foreground">Box Breathing</h2>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      4-second paced rhythm to lower study stress.
                    </p>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-muted-foreground">
                    Cycle {breathingCycle}
                  </span>
                </div>

                <div className="flex-1 flex flex-col items-center justify-center my-8 gap-6">
                  <div className="relative flex items-center justify-center h-48 w-48">
                    <div
                      className={`absolute rounded-full border border-foreground/15 bg-muted/35 transition-all duration-[4000ms] ease-in-out ${
                        breathingState === "inhale"
                          ? "h-44 w-44 opacity-100"
                          : breathingState === "hold"
                            ? "h-44 w-44 opacity-90"
                            : "h-24 w-24 opacity-50"
                      }`}
                    />
                    <div
                      className={`absolute rounded-full border border-border/60 transition-all duration-[4000ms] ease-in-out ${
                        breathingState === "inhale"
                          ? "h-48 w-48 opacity-60"
                          : breathingState === "hold"
                            ? "h-48 w-48 opacity-40"
                            : "h-28 w-28 opacity-20"
                      }`}
                    />

                    <div className="relative z-10 text-center space-y-0.5">
                      <p className="text-lg font-semibold text-foreground capitalize tracking-tight">
                        {breathingState}
                      </p>
                      <p className="text-[11px] font-mono text-muted-foreground">
                        {breathingState === "inhale"
                          ? "4s in"
                          : breathingState === "hold"
                            ? "4s hold"
                            : "4s out"}
                      </p>
                    </div>
                  </div>

                  <p className="text-xs text-muted-foreground text-center max-w-xs leading-relaxed">
                    Inhale for 4 seconds, hold for 4 seconds, exhale for 4 seconds.
                  </p>
                </div>

                <p className="text-center text-xs text-muted-foreground">
                  +10 XP awarded every 2 completed cycles.
                </p>
              </Card>
            )}
          </div>

          {/* Right Sidebar: Session Stats & Riddle List */}
          <aside className="lg:col-span-4 space-y-4">
            <Card className="p-5">
              <div className="flex items-baseline justify-between pb-3 border-b border-border/60">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Standing</p>
                  <p className="text-sm font-semibold text-foreground mt-0.5">{rankLabel}</p>
                </div>
                <p className="text-xl font-semibold font-mono tabular-nums text-foreground">
                  {xp} <span className="text-xs font-sans font-normal text-muted-foreground">XP</span>
                </p>
              </div>

              <dl className="mt-3.5 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <dt className="text-muted-foreground">Riddles solved</dt>
                  <dd className="font-mono tabular-nums font-medium text-foreground">
                    {solvedIds.length} / {mockRiddles.length}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-muted-foreground">Active streak</dt>
                  <dd className="font-mono tabular-nums font-medium text-foreground">
                    {streak} {streak === 1 ? "day" : "days"}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-muted-foreground">Reflex best</dt>
                  <dd className="font-mono tabular-nums font-medium text-foreground">
                    {reflexHighScore}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-muted-foreground">Words unscrambled</dt>
                  <dd className="font-mono tabular-nums font-medium text-foreground">
                    {solvedScramblesCount}
                  </dd>
                </div>
              </dl>
            </Card>

            {activeTab === "riddles" && (
              <Card className="p-5">
                <h3 className="text-xs font-semibold text-foreground pb-3 border-b border-border/60">
                  Riddle Queue
                </h3>

                <div className="mt-2.5 space-y-1">
                  {mockRiddles.map((r, idx) => {
                    const active = idx === activeIdx;
                    const solved = solvedIds.includes(r.id);
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => {
                          setActiveIdx(idx);
                          setUserInput("");
                          setFeedback("idle");
                          setShowHint(false);
                        }}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left text-xs transition cursor-pointer ${
                          active
                            ? "bg-muted text-foreground font-medium"
                            : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                        }`}
                      >
                        <span className="truncate pr-2">
                          <span className="font-mono tabular-nums text-muted-foreground mr-2">
                            {idx + 1}.
                          </span>
                          {r.subject}
                        </span>
                        {solved ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        ) : (
                          <span className="text-[11px] text-muted-foreground/70 shrink-0">
                            {active ? "Active" : "Open"}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </Card>
            )}
          </aside>
        </div>
      </div>
    </AppShell>
  );
}
