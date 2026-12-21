import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { hasMarkdownFormatting, SafeChatInputPreview } from "../SafeChatInputPreview";

describe("SafeChatInputPreview", () => {
  it("detects markdown tokens cleanly", () => {
    expect(hasMarkdownFormatting("plain question")).toBe(false);
    expect(hasMarkdownFormatting("### Heading\n**bold** text")).toBe(true);
    expect(hasMarkdownFormatting("Use `const x = 1` here")).toBe(true);
  });

  it("formats ### headings, **bold**, *italic*, `code`, and lists", () => {
    const { container } = render(
      <SafeChatInputPreview text={"### Key Concept\nThis is **bold**, *italic*, and `code`.\n- First item"} />,
    );

    expect(screen.getByText("Key Concept")).toBeTruthy();
    expect(container.querySelector("strong")?.textContent).toBe("bold");
    expect(container.querySelector("em")?.textContent).toBe("italic");
    expect(container.querySelector("code")?.textContent).toBe("code");
    expect(container.querySelector("li")?.textContent).toContain("First item");
  });

  it("never executes or injects HTML/XSS payloads", () => {
    const payload =
      "### **Safe** <script>window.__xss=1</script>\n<img src=x onerror=alert(1)>";
    const { container } = render(<SafeChatInputPreview text={payload} />);

    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("img")).toBeNull();
    expect(container.textContent).toContain("<script>window.__xss=1</script>");
    expect(container.textContent).toContain("<img src=x onerror=alert(1)>");
  });
});
