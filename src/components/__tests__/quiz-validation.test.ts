import { describe, it, expect } from "vitest";
import {
  cleanMaterialText,
  sampleContent,
  extractMaterialHeadings,
  validateQuestions,
  isGroundedQuiz,
  type QuizQuestion,
} from "@/components/MaterialQuizModal";

const VALID_TECHNICAL_QUESTION: QuizQuestion = {
  questionType: "Code Trace",
  question: "What list is produced by `[x**2 for x in range(4)]`?",
  codeOrFormula: "```python\nresult = [x**2 for x in range(4)]\nprint(result)\n```",
  options: ["`[0, 1, 4, 9]`", "`[1, 4, 9, 16]`", "`[0, 1, 4, 9, 16]`", "`[0, 2, 4, 6]`"],
  correctIndex: 0,
  optionExplanations: [
    "`range(4)` yields 0, 1, 2, 3, whose squares are 0, 1, 4, 9.",
    "Off-by-one: `range(4)` starts at 0 and stops before 4.",
    "Includes 4**2, but `range(4)` is exclusive of 4.",
    "Multiplies by 2 instead of squaring with `**2`.",
  ],
  stepByStepWalkthrough: "1. `range(4)` generates `0, 1, 2, 3`.\n2. Squaring each gives `[0, 1, 4, 9]`.",
  empoweringAnalogyHint: "Think of `range(n)` as counting floors starting from ground floor 0 up to n-1.",
  conceptExplanation: "Python's `range(n)` is zero-indexed and excludes the upper bound `n`.",
  sourceExcerpt: "List comprehensions evaluate expressions over range(n), which runs from 0 to n-1.",
};

describe("MaterialQuizModal content & grounding helpers", () => {
  it("strips [FLASHCARDS] appendix and placeholder workspace strings", () => {
    const raw =
      "General chat workspace\n\nGradient descent updates weights iteratively.\n\n[FLASHCARDS]\nQ: What is GD? | A: Optimizer";
    const cleaned = cleanMaterialText(raw);
    expect(cleaned).toBe("Gradient descent updates weights iteratively.");
    expect(cleaned).not.toContain("[FLASHCARDS]");
    expect(cleaned).not.toContain("General chat workspace");
  });

  it("preserves full materials intact up to 80,000 chars without truncation", () => {
    const fullDoc = "Section 1 intro. " + "X".repeat(25_000) + " Section 9 conclusion.";
    const prepared = sampleContent(fullDoc);
    expect(prepared).toBe(fullDoc);
  });

  it("samples 8 distributed windows across ultra-long documents and rotates offsets per round", () => {
    const longText =
      "A".repeat(15_000) +
      "B".repeat(15_000) +
      "C".repeat(15_000) +
      "D".repeat(15_000) +
      "E".repeat(15_000) +
      "F".repeat(15_000);
    const round0 = sampleContent(longText, 2000, 0);
    const round1 = sampleContent(longText, 2000, 1);

    expect(round0).toContain("A");
    expect(round0).toContain("C");
    expect(round0).toContain("F");
    expect(round0).not.toBe(round1);
  });

  it("extracts section headings across the material for broad quiz coverage", () => {
    const doc = "# Intro\nText\n## Gradient Descent\nMath\n### Regularization\nMore\n## Backpropagation\nEnd";
    expect(extractMaterialHeadings(doc)).toEqual([
      "Intro",
      "Gradient Descent",
      "Regularization",
      "Backpropagation",
    ]);
  });

  it("rejects meta/title/workspace/@ questions and keeps grounded technical questions", () => {
    const badMetaQuestion: QuizQuestion = {
      ...VALID_TECHNICAL_QUESTION,
      question: "In the context of the Python AI MIT Course workspace, what does the '@' symbol typically signify?",
    };
    const missingExcerptQuestion: QuizQuestion = {
      ...VALID_TECHNICAL_QUESTION,
      sourceExcerpt: "",
    };

    const filtered = validateQuestions([
      badMetaQuestion,
      missingExcerptQuestion,
      VALID_TECHNICAL_QUESTION,
    ]);

    expect(filtered).toHaveLength(1);
    expect(filtered[0].question).toBe(VALID_TECHNICAL_QUESTION.question);
  });

  it("isGroundedQuiz rejects legacy quizzes missing walkthrough or optionExplanations", () => {
    const legacyQuiz = [
      {
        question: "What is gradient descent?",
        options: ["A", "B", "C", "D"],
        correctIndex: 0,
        empoweringAnalogyHint: "Walking downhill",
        conceptExplanation: "Minimizes loss.",
        sourceExcerpt: "Gradient descent minimizes loss.",
      },
    ];

    expect(isGroundedQuiz(legacyQuiz)).toBe(false);
    expect(isGroundedQuiz([VALID_TECHNICAL_QUESTION])).toBe(true);
  });
});
