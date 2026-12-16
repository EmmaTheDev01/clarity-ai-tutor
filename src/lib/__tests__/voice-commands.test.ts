import { describe, it, expect } from "vitest";
import { detectVoiceCommand } from "@/lib/voice-commands";

describe("detectVoiceCommand", () => {
  it("detects @quiz and natural quiz phrases", () => {
    const m1 = detectVoiceCommand("@quiz on gradient descent");
    expect(m1.type).toBe("quiz");
    expect(m1.cleanedText).toBe("gradient descent");

    const m2 = detectVoiceCommand("quiz me about Python decorators");
    expect(m2.type).toBe("quiz");
    expect(m2.cleanedText).toBe("Python decorators");
  });

  it("detects audio / podcast commands", () => {
    const m = detectVoiceCommand("explain eigenvectors by audio");
    expect(m.type).toBe("audio");
    expect(m.cleanedText).toBe("eigenvectors");
  });

  it("detects flashcards commands", () => {
    const m = detectVoiceCommand("make flashcards for organic chemistry");
    expect(m.type).toBe("flashcards");
    expect(m.cleanedText).toBe("organic chemistry");
  });

  it("detects complete study pack (@all) commands", () => {
    const m = detectVoiceCommand("generate all for neural networks");
    expect(m.type).toBe("all");
    expect(m.cleanedText).toBe("neural networks");
  });

  it("returns type null for ordinary study prompts", () => {
    const m = detectVoiceCommand("Why does matrix multiplication require matching inner dimensions?");
    expect(m.type).toBeNull();
    expect(m.cleanedText).toBe("Why does matrix multiplication require matching inner dimensions?");
  });
});
