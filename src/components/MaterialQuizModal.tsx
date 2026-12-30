import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { SvgBadge, getUnderstandingCategory } from "@/components/ui/svg-badges";
import { MarkdownRenderer } from "@/components/markdown";
import { generateGeminiStructured } from "@/lib/gemini";
import { supabase } from "@/lib/supabase";
import { triggerCelebration, unlockBadge } from "@/lib/celebration";
import {
  CheckCircle2,
  Lightbulb,
  ArrowRight,
  RotateCcw,
  BookOpen,
  Award,
  Zap,
  X,
  AlertCircle,
  Code2,
  XCircle,
  ListChecks,
} from "lucide-react";
import { toast } from "sonner";

export type QuizQuestionType =
  | "Code Trace"
  | "Calculation"
  | "Debug / Edge Case"
  | "Mechanism"
  | "Applied Scenario";

export interface QuizQuestion {
  question: string;
  questionType?: QuizQuestionType;
  codeOrFormula?: string;
  options: string[];
  correctIndex: number;
  optionExplanations?: string[];
  stepByStepWalkthrough?: string;
  empoweringAnalogyHint: string;
  conceptExplanation: string;
  sourceExcerpt?: string;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Placeholder strings that are not real study content
const PLACEHOLDER_PATTERNS = [
  /^general chat workspace$/gim,
  /\[Supplemental Attachment:[^\]]*\]/g,
  /^Content integrated\.?$/gim,
];

// Questions about the title / workspace / meta-context instead of the actual material
const META_QUESTION_RE =
  /(\bworkspace\b|in the context of (the|this) (course|material|workspace|document)|the title of|this (material|document|course)'s (title|name)|what (is|does) the (title|name)|symbol typically signify|uploaded (file|material)|study material (called|named))/i;

/** Strips flashcards, placeholders, and noise so only real lesson content remains. */
export function cleanMaterialText(raw?: string | null): string {
  if (!raw) return "";
  let text = raw;
  const fcIdx = text.indexOf("[FLASHCARDS]");
  if (fcIdx !== -1) text = text.slice(0, fcIdx);
  for (const re of PLACEHOLDER_PATTERNS) text = text.replace(re, "");
  return text.replace(/\n{3,}/g, "\n\n").trim();
}

/**
 * Prepares the ENTIRE material for dynamic quiz generation.
 * - Up to 80,000 chars (~20k tokens): sends the complete, un-truncated material.
 * - Beyond 80,000 chars: extracts 8 evenly distributed windows spanning 0%–100%
 *   of the document, rotating window offsets per quiz round so every part is covered.
 */
export function sampleContent(text: string, maxChars = 80_000, round = 0): string {
  if (text.length <= maxChars) return text;
  const windowCount = 8;
  const sep = "\n\n[...]\n\n";
  const budget = Math.max(400, maxChars - sep.length * (windowCount - 1));
  const sliceLen = Math.floor(budget / windowCount);
  const stride = Math.floor((text.length - sliceLen) / Math.max(1, windowCount - 1));
  const maxShift = Math.max(0, stride - sliceLen);
  const shift = maxShift > 0 ? Math.floor(((round % 4) / 4) * maxShift) : 0;

  const parts: string[] = [];
  for (let i = 0; i < windowCount; i++) {
    const rawStart = i * stride + (i === windowCount - 1 ? 0 : shift);
    const start = Math.min(Math.max(0, rawStart), Math.max(0, text.length - sliceLen));
    parts.push(text.slice(start, start + sliceLen));
  }
  return parts.join(sep);
}

/** Extracts section headings from markdown/text so the AI spreads questions across the entire material. */
export function extractMaterialHeadings(text: string, maxHeadings = 20): string[] {
  const headings: string[] = [];
  const lines = text.split("\n");
  for (const line of lines) {
    const m = line.match(/^\s{0,3}#{1,4}\s+(.{3,90})$/);
    if (m) {
      const clean = m[1].replace(/[*`#]/g, "").trim();
      if (clean && !headings.includes(clean)) {
        headings.push(clean);
        if (headings.length >= maxHeadings) break;
      }
    }
  }
  return headings;
}

const QUIZ_HISTORY_PREFIX = "purelearn_quiz_history_";

function getPreviouslyAskedQuestions(key: string): string[] {
  if (typeof window === "undefined" || !window.localStorage) return [];
  try {
    const raw = localStorage.getItem(`${QUIZ_HISTORY_PREFIX}${key}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(-20) : [];
  } catch {
    return [];
  }
}

function recordAskedQuestions(key: string, newQuestions: QuizQuestion[]): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    const prev = getPreviouslyAskedQuestions(key);
    const merged = [...prev, ...newQuestions.map((q) => q.question)].slice(-20);
    localStorage.setItem(`${QUIZ_HISTORY_PREFIX}${key}`, JSON.stringify(merged));
  } catch {
    // Best-effort storage
  }
}

/** Keeps only well-formed, technical, content-grounded questions. */
export function validateQuestions(raw: QuizQuestion[]): QuizQuestion[] {
  return (raw || []).filter((q) => {
    if (!q || typeof q.question !== "string" || !Array.isArray(q.options)) return false;
    if (q.options.length !== 4) return false;
    if (typeof q.correctIndex !== "number" || q.correctIndex < 0 || q.correctIndex > 3) return false;
    if (META_QUESTION_RE.test(q.question)) return false;
    if (!q.sourceExcerpt || q.sourceExcerpt.trim().length < 15) return false;
    return true;
  });
}

/** A stored quiz is reusable only if it is grounded AND includes the teachful technical fields. */
export function isGroundedQuiz(questions: unknown): questions is QuizQuestion[] {
  return (
    Array.isArray(questions) &&
    questions.length > 0 &&
    questions.every(
      (q: any) =>
        q &&
        typeof q.sourceExcerpt === "string" &&
        q.sourceExcerpt.trim().length > 0 &&
        Array.isArray(q.optionExplanations) &&
        q.optionExplanations.length === 4 &&
        typeof q.stepByStepWalkthrough === "string" &&
        q.stepByStepWalkthrough.trim().length > 0 &&
        !META_QUESTION_RE.test(q.question || "")
    )
  );
}

interface MaterialQuizModalProps {
  isOpen: boolean;
  onClose: () => void;
  materialTitle?: string | null;
  materialContent?: string | null;
  materialId?: string | null;
  onRewardClaimed?: (xp: number, tokens: number) => void;
}

export function MaterialQuizModal({
  isOpen,
  onClose,
  materialTitle,
  materialContent,
  materialId,
  onRewardClaimed,
}: MaterialQuizModalProps) {
  const resolvedTitle = materialTitle || "Learning Material";
  const resolvedContent = materialContent || "";
  const [loading, setLoading] = useState(false);
  const [regenerateNonce, setRegenerateNonce] = useState(0);
  const [emptyNotice, setEmptyNotice] = useState<string | null>(null);
  const [activeQuizId, setActiveQuizId] = useState<string | null>(null);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [showAnalogy, setShowAnalogy] = useState(false);
  const [answeredCorrectly, setAnsweredCorrectly] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [failedCount, setFailedCount] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [savingReward, setSavingReward] = useState(false);
  const [newUnderstanding, setNewUnderstanding] = useState<{
    level: string;
    badgeType: string;
    description: string;
    nextThreshold: number;
  } | null>(null);

  function resetState() {
    setCurrentIndex(0);
    setSelectedOption(null);
    setShowAnalogy(false);
    setAnsweredCorrectly(false);
    setSubmitted(false);
    setFailedCount(0);
    setCompleted(false);
    setSavingReward(false);
    setNewUnderstanding(null);
    setEmptyNotice(null);
  }

  // Dynamically generate a fresh quiz from the ENTIRE material on every launch (never static)
  useEffect(() => {
    if (!isOpen) {
      resetState();
      return;
    }

    let cancelled = false;

    async function loadOrGenerateQuiz() {
      setLoading(true);
      resetState();
      setQuestions([]);

      try {
        const isValidUuid = Boolean(materialId && UUID_RE.test(materialId));

        // 1. Always read the full, freshest material body from the database — never rely on the title
        let dbContent = "";
        if (isValidUuid) {
          const { data: matData } = await supabase
            .from("materials")
            .select("id, content")
            .eq("id", materialId)
            .maybeSingle();
          dbContent = matData?.content || "";
        }

        // 2. Combine the entire database material body + any passed-in lesson/chat text
        const cleanedDb = cleanMaterialText(dbContent);
        const cleanedPassed = cleanMaterialText(resolvedContent);
        const sourceText =
          cleanedPassed && !cleanedDb.includes(cleanedPassed.slice(0, 200))
            ? [cleanedDb, cleanedPassed].filter(Boolean).join("\n\n---\n\n")
            : cleanedDb || cleanedPassed;

        if (sourceText.length < 150) {
          if (cancelled) return;
          setEmptyNotice(
            "This material doesn't have enough readable content yet to build a meaningful quiz. Open the material, upload the document or notes, or chat with the tutor about it first — the quiz is built only from what's actually inside the material."
          );
          setLoading(false);
          return;
        }

        const historyKey = materialId || resolvedTitle.slice(0, 60);
        const previouslyAsked = getPreviouslyAskedQuestions(historyKey);
        const roundIndex = Math.floor(previouslyAsked.length / 5) + regenerateNonce;
        const materialBody = sampleContent(sourceText, 80_000, roundIndex);
        const headings = extractMaterialHeadings(sourceText);

        // 4. Generate technical, non-essay, teachful questions grounded strictly in the material body
        const schema = {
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
                  question: {
                    type: "STRING",
                    description:
                      "Crisp 1-2 sentence technical question (no essay prose). Use inline `code` or $math$ where appropriate.",
                  },
                  codeOrFormula: {
                    type: "STRING",
                    description:
                      "Optional concise fenced code block (3-8 lines, e.g. ```python ... ```) or display LaTeX formula ($$...$$) that the student must trace, debug, or evaluate. Leave empty string if not needed.",
                  },
                  options: {
                    type: "ARRAY",
                    items: { type: "STRING" },
                    description:
                      "Exactly 4 SHORT, crisp technical options (values, outputs, expressions, formulas, or 2-12 word phrases — NEVER essay sentences). Use `code` or $math$ when fitting.",
                  },
                  correctIndex: { type: "INTEGER" },
                  optionExplanations: {
                    type: "ARRAY",
                    items: { type: "STRING" },
                    description:
                      "Exactly 4 targeted 1-sentence explanations (matching options 0-3). For wrong options, explain the exact technical bug/misconception (e.g. off-by-one, wrong sign, complexity error). For the correct option, explain why it holds.",
                  },
                  stepByStepWalkthrough: {
                    type: "STRING",
                    description:
                      "Concise 2-4 step numbered technical walkthrough (markdown, using `code` or $math$) teaching the student HOW to solve/derive the answer.",
                  },
                  sourceExcerpt: {
                    type: "STRING",
                    description:
                      "A short verbatim quote (1-2 sentences) copied from the MATERIAL BODY that proves the correct answer.",
                  },
                  empoweringAnalogyHint: {
                    type: "STRING",
                    description:
                      "A brief technical or intuitive nudge that helps the student rethink without giving away the answer.",
                  },
                  conceptExplanation: {
                    type: "STRING",
                    description: "A crisp 1-2 sentence key takeaway rule the student should remember.",
                  },
                },
                required: [
                  "questionType",
                  "question",
                  "codeOrFormula",
                  "options",
                  "correctIndex",
                  "optionExplanations",
                  "stepByStepWalkthrough",
                  "sourceExcerpt",
                  "empoweringAnalogyHint",
                  "conceptExplanation",
                ],
              },
            },
          },
          required: ["questions"],
        };

        const systemInstruction = `You are PureLearn AI, an elite technical instructor (MIT/Stanford STEM caliber) authoring a hands-on, teachful technical quiz from a student's study material.

STRICT TECHNICAL & PEDAGOGICAL RULES:
1. TECHNICAL, NOT ESSAY:
   - Ask concrete, problem-solving questions: trace a short code snippet's output, spot a bug/edge case, compute/evaluate a formula with specific values, predict system/algorithm behavior, or apply a mechanism to a concrete scenario.
   - NEVER write vague essay-style questions ("Which statement best summarizes...", "What is the definition of...").
   - Whenever the material involves code, syntax, algorithms, equations, or data structures, include a short, concrete snippet in \`codeOrFormula\` (3-8 lines of fenced code like \`\`\`python ... \`\`\` or display LaTeX \`$$...$$\`) that the student must actively trace or solve.
   - Keep \`question\` crisp (1-2 sentences). Keep every option in \`options\` SHORT and PUNCHY (exact outputs, values, expressions, formulas, or 2-12 word technical phrases — NEVER long multi-clause sentences).
2. STRICTLY GROUNDED IN THE MATERIAL BODY:
   - Every question MUST be grounded in the MATERIAL BODY below.
   - NEVER ask about the material's title, file name, course name, workspace, platform, or app UI symbols (e.g. "@"). Treat the title as invisible.
   - \`sourceExcerpt\` must be a short VERBATIM quote from the MATERIAL BODY supporting the answer.
3. DEEPLY TEACHFUL FEEDBACK:
   - \`optionExplanations\`: 4 sharp 1-sentence diagnostics (index 0-3 matching \`options\`). Each wrong option's explanation must diagnose the EXACT technical error (e.g., "Forgets that range(5) stops at 4, not 5" or "Confuses $O(n \\log n)$ with $O(n^2)$").
   - \`stepByStepWalkthrough\`: A crisp 2-4 step numbered breakdown (using inline \`code\` or \`$math$\`) teaching the student the exact method to solve the problem.
   - \`empoweringAnalogyHint\`: A short intuitive or technical nudge that guides without spoiling.
   - \`conceptExplanation\`: A memorable 1-2 sentence technical rule/takeaway.
4. VARIETY & DISTRACTORS:
   - Mix question types across the 5 questions and cover different parts of the material.
   - Distractors must be realistic technical mistakes (off-by-one errors, inverted signs, wrong complexity, common edge-case bugs) — never obviously silly choices.
   - Vary \`correctIndex\` across 0, 1, 2, 3.`;

        const headingsBlock =
          headings.length > 1
            ? `\n\nSECTIONS DETECTED ACROSS THIS MATERIAL (spread your 5 questions across DIFFERENT sections from start to end):\n- ${headings.join("\n- ")}`
            : "";

        const avoidBlock =
          previouslyAsked.length > 0
            ? `\n\nPREVIOUSLY ASKED QUESTIONS — DO NOT REPEAT OR REPHRASE THESE (pick fresh sections, concepts, calculations, or edge cases from elsewhere in the material):\n- ${previouslyAsked.slice(-12).join("\n- ")}`
            : "";

        const buildPrompt = (strict: boolean) =>
          `Write 5 FRESH, dynamic, hands-on technical multiple-choice questions drawn across the ENTIRE material body below (beginning, early-middle, middle, late-middle, and end — never cluster questions in the opening paragraphs).${headingsBlock}${avoidBlock}${
            strict
              ? "\n\nIMPORTANT: Your previous attempt lacked verbatim source excerpts or asked meta/title questions. Ground every question in the material body, include a verbatim sourceExcerpt, and keep options crisp and technical."
              : ""
          }\n\n=== FULL MATERIAL BODY START (${sourceText.length} chars) ===\n${materialBody}\n=== FULL MATERIAL BODY END ===`;

        let validQuestions: QuizQuestion[] = [];
        for (let attempt = 0; attempt < 2 && validQuestions.length < 3; attempt++) {
          const result = await generateGeminiStructured<{ questions: QuizQuestion[] }>({
            systemInstruction,
            prompt: buildPrompt(attempt > 0),
            responseSchema: schema,
            temperature: attempt === 0 ? 0.55 : 0.25,
            maxOutputTokens: 4096,
          });
          const validated = validateQuestions(result.data?.questions || []);
          if (validated.length > validQuestions.length) validQuestions = validated;
        }

        if (cancelled) return;

        if (validQuestions.length === 0) {
          setEmptyNotice(
            "The AI couldn't produce questions grounded in this material's content. Please try regenerating."
          );
          setLoading(false);
          return;
        }

        // Remember these questions so the next quiz session dynamically explores new parts of the material
        recordAskedQuestions(historyKey, validQuestions);

        // 5. Persist the grounded quiz and link it to the material
        const { data: authUser } = await supabase.auth.getUser();
        const currentUserId = authUser?.user?.id;

        if (currentUserId) {
          const { data: newQuiz } = await supabase
            .from("quizzes")
            .insert({
              title: `Quiz for ${resolvedTitle}`,
              teacher_id: currentUserId,
              material_id: isValidUuid ? materialId : null,
              questions: validQuestions,
            })
            .select("id")
            .maybeSingle();

          if (newQuiz) {
            setActiveQuizId(newQuiz.id);
            if (isValidUuid) {
              await supabase.from("materials").update({ quiz_id: newQuiz.id }).eq("id", materialId);
            }
          }
        }

        setQuestions(validQuestions);
      } catch (err) {
        if (!cancelled) {
          setEmptyNotice("Failed to generate a quiz for this material. Please check your connection and try again.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadOrGenerateQuiz();
    return () => {
      cancelled = true;
    };
  }, [isOpen, resolvedTitle, resolvedContent, materialId, regenerateNonce]);

  const currentQ = questions[currentIndex];

  const handleSelectOption = (idx: number) => {
    if (answeredCorrectly) return;
    setSelectedOption(idx);
    setSubmitted(false);
  };

  const handleSubmitAnswer = () => {
    if (selectedOption === null || !currentQ) return;
    setSubmitted(true);

    if (selectedOption === currentQ.correctIndex) {
      setAnsweredCorrectly(true);
      setShowAnalogy(false);
    } else {
      setAnsweredCorrectly(false);
      setShowAnalogy(true);
      setFailedCount((prev) => prev + 1);
    }
  };

  const handleNext = async () => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex((prev) => prev + 1);
      setSelectedOption(null);
      setShowAnalogy(false);
      setAnsweredCorrectly(false);
      setSubmitted(false);
    } else {
      await handleCompleteQuiz();
    }
  };

  const handleCompleteQuiz = async () => {
    setCompleted(true);
    setSavingReward(true);

    try {
      triggerCelebration({ particleCount: 90 });
      unlockBadge("quiz_master");

      const { data: userData } = await supabase.auth.getUser();
      const userId = userData?.user?.id;

      if (userId) {
        const isFullyMastered = failedCount === 0;
        const awardedXp = isFullyMastered ? 150 : 75;
        const awardedTokens = isFullyMastered ? 5 : 2;
        const isValidUuid =
          materialId &&
          /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(materialId);

        const scorePercent = Math.max(
          0,
          Math.round(
            ((questions.length - Math.min(questions.length, failedCount)) / questions.length) * 100
          )
        );

        // 1. Insert authentic attempt into public.quiz_attempts linked with quiz_id
        try {
          await supabase.from("quiz_attempts").insert({
            quiz_id: activeQuizId,
            student_id: userId,
            material_id: isValidUuid ? materialId : null,
            material_title: resolvedTitle,
            score: scorePercent,
            passed: isFullyMastered,
            questions_answered: questions.length,
            questions_failed: failedCount,
            confidence_level: 5,
          });
        } catch (attemptErr) {
        }

        // 2. Query real database counts for completed & mastered quizzes
        const [
          { count: realCompletedCount },
          { count: realMasteredCount },
          { data: currentProfile },
        ] = await Promise.all([
          supabase
            .from("quiz_attempts")
            .select("*", { count: "exact", head: true })
            .eq("student_id", userId),
          supabase
            .from("quiz_attempts")
            .select("*", { count: "exact", head: true })
            .eq("student_id", userId)
            .gte("score", 80),
          supabase
            .from("student_profiles")
            .select("daily_bonus_tokens, xp")
            .eq("student_id", userId)
            .maybeSingle(),
        ]);

        const totalCompleted = realCompletedCount || 1;
        const totalMastered = realMasteredCount || (isFullyMastered ? 1 : 0);
        const categoryInfo = getUnderstandingCategory(totalMastered);
        setNewUnderstanding(categoryInfo);

        const currentBonusTokens = Number(currentProfile?.daily_bonus_tokens || 0);
        const currentXp = Number(currentProfile?.xp || 0);

        // 3. Update student profile with real database stats
        try {
          await supabase
            .from("student_profiles")
            .update({
              quizzes_mastered: totalMastered,
              quizzes_answered: totalCompleted,
              understanding_level: categoryInfo.level,
              daily_bonus_tokens: currentBonusTokens + awardedTokens,
              xp: currentXp + awardedXp,
              updated_at: new Date().toISOString(),
            })
            .eq("student_id", userId);
        } catch (updateErr) {
        }

        // 4. Log in user audit logs
        try {
          await supabase.from("user_logs").insert({
            user_id: userId,
            action_type: isFullyMastered ? "quiz_mastered" : "quiz_completed",
            details: `Quiz for "${resolvedTitle}" completed with score ${scorePercent}%. Mastered: ${isFullyMastered}. Real level: ${categoryInfo.level}.`,
          });
        } catch (logErr) {
        }

        if (onRewardClaimed) {
          onRewardClaimed(awardedXp, awardedTokens);
        }

        if (isFullyMastered) {
          toast.success(
            `Understanding Mastered! +${awardedXp} XP & +${awardedTokens} Daily Bonus Tokens recorded.`
          );
        } else {
          toast.info(`Quiz completed! +${awardedXp} XP recorded.`);
        }
      } else {
        const cat = getUnderstandingCategory(1);
        setNewUnderstanding(cat);
      }
    } catch (err) {
    } finally {
      setSavingReward(false);
    }
  };

  const progressPercent = questions.length
    ? Math.round(((currentIndex + (answeredCorrectly ? 1 : 0)) / questions.length) * 100)
    : 0;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col bg-card border-border shadow-2xl p-0 overflow-hidden sm:rounded-2xl [&>button:last-child]:hidden">
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-border/60 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <DialogTitle className="text-base sm:text-lg font-bold text-foreground tracking-tight">
              Understanding Assessment
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground mt-0.5 line-clamp-1">
              {resolvedTitle}
            </DialogDescription>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!completed && !loading && questions.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => setRegenerateNonce((n) => n + 1)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted-foreground hover:text-foreground px-2.5 py-1 rounded-full border border-border hover:bg-muted transition cursor-pointer"
                  title="Generate a fresh set of questions from this material"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span className="hidden sm:inline">New questions</span>
                </button>
                <span className="text-xs font-semibold text-primary px-2.5 py-1 rounded-full bg-primary/10 border border-primary/20 tabular-nums">
                  {currentIndex + 1} / {questions.length}
                </span>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition cursor-pointer"
              aria-label="Close"
              title="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto flex-1">
          {loading ? (
            <div className="space-y-5 py-2" aria-label="Loading quiz questions">
              {/* Progress bar skeleton */}
              <Skeleton className="h-1.5 w-full rounded-full" />

              {/* Question prompt skeleton */}
              <div className="space-y-2.5 pt-1">
                <Skeleton className="h-5 w-11/12 rounded-lg" />
                <Skeleton className="h-5 w-2/3 rounded-lg" />
              </div>

              {/* Four answer option card skeletons */}
              <div className="space-y-2.5 pt-1">
                {["w-3/4", "w-2/3", "w-4/5", "w-1/2"].map((widthClass, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-3 p-3.5 rounded-xl border border-border/60 bg-muted/20"
                  >
                    <Skeleton className="h-7 w-7 rounded-full shrink-0" />
                    <Skeleton className={`h-4 ${widthClass} rounded-md`} />
                  </div>
                ))}
              </div>

              {/* Footer status & button skeleton */}
              <div className="flex items-center justify-between pt-2">
                <p className="text-xs font-medium text-muted-foreground">
                  Reading your material &amp; writing questions…
                </p>
                <Skeleton className="h-9 w-28 rounded-full" />
              </div>
            </div>
          ) : emptyNotice ? (
            <div className="py-10 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-500 flex items-center justify-center mx-auto">
                <AlertCircle className="w-6 h-6" />
              </div>
              <h4 className="text-sm font-bold text-foreground">
                Quiz Unavailable
              </h4>
              <p className="text-xs text-muted-foreground max-w-sm mx-auto leading-relaxed">
                {emptyNotice}
              </p>
              <div className="pt-2 flex items-center justify-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onClose}
                  className="text-xs font-semibold px-4 py-2 rounded-full"
                >
                  Close
                </Button>
                <Button
                  size="sm"
                  onClick={() => setRegenerateNonce((n) => n + 1)}
                  className="text-xs font-semibold px-4 py-2 rounded-full"
                >
                  <RotateCcw className="w-3.5 h-3.5 mr-1" />
                  Try Again
                </Button>
              </div>
            </div>
          ) : completed ? (
            /* Mastery Celebration Screen */
            <div className="py-6 text-center space-y-6">
              <div className="flex justify-center items-center space-x-6">
                <SvgBadge type="quiz_master" size={84} />
                {newUnderstanding && (
                  <SvgBadge type={newUnderstanding.badgeType} size={84} />
                )}
              </div>

              <div className="space-y-1.5">
                <h3 className="text-xl font-bold tracking-tight text-foreground">
                  {failedCount === 0 ? "Concept Mastery Achieved!" : "Assessment Completed!"}
                </h3>
                <p className="text-xs text-muted-foreground max-w-md mx-auto">
                  {failedCount === 0
                    ? "You answered every question right on your first try! Your understanding rank and bonus tokens have been recorded in the database."
                    : "Great effort applying core principles! Your authentic quiz attempt has been recorded in your study profile."}
                </p>
              </div>

              {/* Reward Highlights */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-lg mx-auto">
                <Card className="p-3 bg-muted/40 border-border text-center rounded-xl">
                  <div className="flex items-center justify-center text-primary mb-1">
                    <Zap className="w-4 h-4 mr-1 stroke-[2.5]" />
                    <span className="text-[11px] font-semibold text-muted-foreground">XP Gained</span>
                  </div>
                  <div className="text-lg font-black text-foreground">
                    +{failedCount === 0 ? 150 : 75} XP
                  </div>
                </Card>

                <Card className="p-3 bg-muted/40 border-border text-center rounded-xl">
                  <div className="flex items-center justify-center text-primary mb-1">
                    <Award className="w-4 h-4 mr-1 stroke-[2.5]" />
                    <span className="text-[11px] font-semibold text-muted-foreground">Daily Tokens</span>
                  </div>
                  <div className="text-lg font-black text-foreground">
                    +{failedCount === 0 ? 5 : 2} Free
                  </div>
                </Card>

                <Card className="p-3 bg-muted/40 border-border text-center rounded-xl">
                  <div className="flex items-center justify-center text-primary mb-1">
                    <CheckCircle2 className="w-4 h-4 mr-1 stroke-[2.5]" />
                    <span className="text-[11px] font-semibold text-muted-foreground">Rank</span>
                  </div>
                  <div className="text-xs font-bold text-foreground truncate">
                    {newUnderstanding?.level || "Scholar"}
                  </div>
                </Card>
              </div>

              <div className="pt-2">
                <Button
                  onClick={onClose}
                  className="font-bold px-8 py-2.5 rounded-full bg-primary text-primary-foreground hover:bg-primary/90 shadow-md text-xs"
                >
                  Return to Learning
                </Button>
              </div>
            </div>
          ) : currentQ ? (
            /* Active Question Screen */
            <div className="space-y-6">
              <div className="w-full bg-border/60 h-1.5 rounded-full overflow-hidden">
                <div
                  className="bg-primary h-full transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>

              {/* Question text */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Question {currentIndex + 1}
                  </span>
                  {currentQ.questionType && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-primary/25 bg-primary/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary">
                      <Code2 className="w-3 h-3" />
                      {currentQ.questionType}
                    </span>
                  )}
                </div>
                <div className="text-base sm:text-lg font-bold text-foreground leading-snug [&_*]:!text-base sm:[&_*]:!text-lg [&_p]:m-0">
                  <MarkdownRenderer content={currentQ.question} />
                </div>
                {currentQ.codeOrFormula && currentQ.codeOrFormula.trim().length > 0 && (
                  <div className="rounded-xl border border-border/80 bg-muted/30 p-3.5 overflow-x-auto text-xs sm:text-sm">
                    <MarkdownRenderer content={currentQ.codeOrFormula} />
                  </div>
                )}
              </div>

              {/* Multiple Choice Options */}
              <div className="space-y-2.5">
                {currentQ.options.map((opt, idx) => {
                  const isSelected = selectedOption === idx;
                  const isCorrect = currentQ.correctIndex === idx;

                  let borderStyle = "border-border hover:border-border/80 bg-background";
                  let textStyle = "text-foreground";

                  if (submitted) {
                    if (isCorrect) {
                      borderStyle = "border-emerald-500 bg-emerald-500/10 dark:bg-emerald-950/20";
                      textStyle = "text-emerald-700 dark:text-emerald-300 font-semibold";
                    } else if (isSelected && !isCorrect) {
                      borderStyle = "border-rose-500 bg-rose-500/10 dark:bg-rose-950/20";
                      textStyle = "text-rose-700 dark:text-rose-300";
                    }
                  } else if (isSelected) {
                    borderStyle = "border-primary bg-primary/10 shadow-xs";
                  }

                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={submitted && answeredCorrectly}
                      onClick={() => handleSelectOption(idx)}
                      className={`w-full text-left p-3.5 rounded-xl border transition-all flex items-start space-x-3 cursor-pointer ${borderStyle}`}
                    >
                      <div
                        className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 mt-0.5 border ${
                          isSelected
                            ? "bg-primary text-primary-foreground border-primary"
                            : "bg-muted/40 text-muted-foreground border-border"
                        }`}
                      >
                        {String.fromCharCode(65 + idx)}
                      </div>
                      <div className={`min-w-0 flex-1 text-xs sm:text-sm leading-relaxed [&_p]:m-0 ${textStyle}`}>
                        <MarkdownRenderer content={opt} />
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Targeted Wrong-Answer Diagnosis + Hint */}
              {showAnalogy && (
                <div className="space-y-3 animate-in fade-in zoom-in-95 duration-200">
                  {selectedOption !== null && currentQ.optionExplanations?.[selectedOption] && (
                    <div className="p-4 rounded-xl border border-rose-500/30 bg-rose-500/10 space-y-1.5">
                      <div className="flex items-center space-x-2 text-rose-600 dark:text-rose-400 font-bold text-xs">
                        <XCircle className="w-4 h-4 shrink-0" />
                        <span>Why Option {String.fromCharCode(65 + selectedOption)} misses the mark</span>
                      </div>
                      <div className="text-xs text-foreground/95 leading-relaxed [&_p]:m-0">
                        <MarkdownRenderer content={currentQ.optionExplanations[selectedOption]} />
                      </div>
                    </div>
                  )}

                  <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/10 space-y-1.5">
                    <div className="flex items-center space-x-2 text-amber-600 dark:text-amber-400 font-bold text-xs">
                      <Lightbulb className="w-4 h-4 shrink-0" />
                      <span>Technical Hint</span>
                    </div>
                    <div className="text-xs text-foreground/90 leading-relaxed [&_p]:m-0">
                      <MarkdownRenderer content={currentQ.empoweringAnalogyHint} />
                    </div>
                    <p className="text-[11px] text-muted-foreground font-medium pt-0.5">
                      Use this clue to re-evaluate the options and try again.
                    </p>
                  </div>
                </div>
              )}

              {/* Teachful Correct Feedback: Walkthrough + Core Principle + Source */}
              {answeredCorrectly && (
                <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 space-y-3 animate-in fade-in zoom-in-95 duration-200">
                  <div className="space-y-1">
                    <div className="flex items-center space-x-2 text-emerald-600 dark:text-emerald-400 font-bold text-xs">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>Correct — Key Takeaway</span>
                    </div>
                    <div className="text-xs text-foreground leading-relaxed [&_p]:m-0">
                      <MarkdownRenderer content={currentQ.conceptExplanation} />
                    </div>
                  </div>

                  {currentQ.stepByStepWalkthrough && (
                    <div className="rounded-lg border border-emerald-500/20 bg-background/70 p-3 space-y-1.5">
                      <div className="flex items-center space-x-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                        <ListChecks className="w-3.5 h-3.5" />
                        <span>Step-by-Step Walkthrough</span>
                      </div>
                      <div className="text-xs text-foreground/95 leading-relaxed">
                        <MarkdownRenderer content={currentQ.stepByStepWalkthrough} />
                      </div>
                    </div>
                  )}

                  {currentQ.sourceExcerpt && (
                    <blockquote className="border-l-2 border-emerald-500/50 pl-3 text-[11px] text-muted-foreground italic leading-relaxed">
                      <span className="not-italic font-semibold text-foreground/80">From your material: </span>
                      “{currentQ.sourceExcerpt}”
                    </blockquote>
                  )}
                </div>
              )}

              {/* Bottom Action Footer */}
              <div className="pt-3 border-t border-border/60 flex items-center justify-between">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onClose}
                  className="text-xs font-semibold px-4 py-2 border-border text-muted-foreground hover:text-foreground hover:bg-muted/40 rounded-full"
                >
                  Cancel
                </Button>

                <div className="flex items-center space-x-2">
                  {answeredCorrectly ? (
                    <Button
                      type="button"
                      onClick={handleNext}
                      className="font-bold text-xs px-5 py-2.5 rounded-full bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm flex items-center space-x-1.5"
                    >
                      <span>
                        {currentIndex < questions.length - 1 ? "Next Question" : "Finish Quiz"}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Button>
                  ) : submitted && !answeredCorrectly ? (
                    <Button
                      type="button"
                      onClick={() => {
                        setSubmitted(false);
                        setSelectedOption(null);
                      }}
                      className="font-bold text-xs px-5 py-2.5 rounded-full bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm"
                    >
                      Try Again
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      disabled={selectedOption === null}
                      onClick={handleSubmitAnswer}
                      className="font-bold text-xs px-6 py-2.5 rounded-full bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm disabled:opacity-50"
                    >
                      Submit
                    </Button>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="py-8 text-center text-sm text-muted-foreground">
              No questions found.
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
