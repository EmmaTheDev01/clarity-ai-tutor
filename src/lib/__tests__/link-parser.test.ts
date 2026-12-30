import { describe, it, expect } from "vitest";
import { extractUrlsFromText, extractYouTubeVideoId, isYouTubeUrl } from "../link-parser";

describe("link-parser YouTube & chat URL recognition", () => {
  it("extracts YouTube video IDs from all standard URL formats", () => {
    expect(extractYouTubeVideoId("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(extractYouTubeVideoId("https://youtu.be/dQw4w9WgXcQ?t=42")).toBe("dQw4w9WgXcQ");
    expect(extractYouTubeVideoId("https://m.youtube.com/watch?v=dQw4w9WgXcQ&list=PL123")).toBe("dQw4w9WgXcQ");
    expect(extractYouTubeVideoId("https://www.youtube.com/shorts/dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(extractYouTubeVideoId("https://www.youtube.com/live/dQw4w9WgXcQ?feature=share")).toBe("dQw4w9WgXcQ");
    expect(extractYouTubeVideoId("https://www.youtube.com/embed/dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(extractYouTubeVideoId("youtu.be/dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(isYouTubeUrl("https://example.com/article")).toBe(false);
  });

  it("extracts full and bare URLs cleanly from natural chat prompts without trailing punctuation", () => {
    const urls = extractUrlsFromText(
      "Can you explain this lecture https://youtu.be/aircAruvnKk?t=10, and also check www.wikipedia.org/wiki/Backpropagation!",
    );
    expect(urls).toEqual([
      "https://youtu.be/aircAruvnKk?t=10",
      "https://www.wikipedia.org/wiki/Backpropagation",
    ]);
  });

  it("recognizes bare youtube.com links pasted without https://", () => {
    const urls = extractUrlsFromText("Summarize youtube.com/watch?v=aircAruvnKk please.");
    expect(urls).toEqual(["https://youtube.com/watch?v=aircAruvnKk"]);
  });
});
