import { describe, it, expect } from "vitest";
import { cleanLatexMathSyntax } from "@/components/markdown";

describe("cleanLatexMathSyntax", () => {
  it("normalizes unicode math operators to valid KaTeX commands", () => {
    const out = cleanLatexMathSyntax("Δx × ∂y");
    expect(out).toContain("\\Delta x");
    expect(out).toContain("\\times");
    expect(out).toContain("\\partial y");
  });

  it("converts undefined AI pseudo-macros into \\operatorname{}", () => {
    expect(cleanLatexMathSyntax("\\softmax(z) + \\relu(x)")).toBe(
      "\\operatorname{softmax}(z) + \\operatorname{relu}(x)",
    );
  });

  it("balances unclosed curly braces safely", () => {
    expect(cleanLatexMathSyntax("\\frac{a}{b")).toBe("\\frac{a}{b}");
  });

  it("wraps plain multi-word English phrases in \\text{}", () => {
    expect(cleanLatexMathSyntax("Positive Predictive Value")).toBe(
      "\\text{Positive Predictive Value}",
    );
  });
});
