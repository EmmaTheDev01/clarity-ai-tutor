import { describe, it, expect } from "vitest";
import { isIpynbFile, parseIpynbSafely } from "../ipynb-parser";

describe("ipynb-parser security & extraction", () => {
  it("detects .ipynb files by extension or MIME type", () => {
    expect(isIpynbFile({ name: "linear_regression.ipynb", type: "" })).toBe(true);
    expect(isIpynbFile({ name: "LAB.IPYNB", type: "application/json" })).toBe(true);
    expect(isIpynbFile({ name: "notebook", type: "application/x-ipynb+json" })).toBe(true);
    expect(isIpynbFile({ name: "notes.pdf", type: "application/pdf" })).toBe(false);
  });

  it("extracts markdown, code cells, and text/plain outputs cleanly", () => {
    const nb = JSON.stringify({
      nbformat: 4,
      nbformat_minor: 5,
      metadata: { kernelspec: { language: "python" } },
      cells: [
        { cell_type: "markdown", source: ["## Gradient Descent\n", "Minimizes loss $L(\\theta)$."] },
        {
          cell_type: "code",
          source: ["import numpy as np\n", "print(2 + 2)"],
          outputs: [
            { output_type: "stream", name: "stdout", text: ["4\n"] },
          ],
        },
      ],
    });

    const md = parseIpynbSafely(nb, "gradient_descent.ipynb");
    expect(md).toContain("# gradient_descent");
    expect(md).toContain("## Gradient Descent");
    expect(md).toContain("```python");
    expect(md).toContain("print(2 + 2)");
    expect(md).toContain("**Output:**");
    expect(md).toContain("4");
  });

  it("strips XSS script/iframe tags and javascript: URIs from markdown and drops HTML/JS outputs", () => {
    const maliciousNb = JSON.stringify({
      nbformat: 4,
      metadata: { kernelspec: { language: "python;rm -rf /" } },
      cells: [
        {
          cell_type: "markdown",
          source: [
            "Intro <script>alert('xss')</script><img src=x onerror=alert(1)> [click](javascript:alert(2))",
          ],
        },
        {
          cell_type: "code",
          source: ["print('ok')"],
          outputs: [
            {
              output_type: "display_data",
              data: {
                "text/html": ["<script>stealCookies()</script><iframe srcdoc='<script>1</script>'></iframe>"],
                "application/javascript": ["window.location='https://evil.test'"],
                "image/svg+xml": ["<svg onload=alert(1)></svg>"],
                "text/plain": ["Safe plain output"],
              },
            },
          ],
        },
      ],
    });

    const md = parseIpynbSafely(maliciousNb, "evil.ipynb");
    expect(md).not.toContain("<script");
    expect(md).not.toContain("<iframe");
    expect(md).not.toContain("onerror=");
    expect(md).not.toContain("javascript:");
    expect(md).not.toContain("stealCookies");
    expect(md).not.toContain("evil.test");
    expect(md).toContain("Safe plain output");
    // Language tag sanitized to safe chars only
    expect(md).not.toContain("rm -rf");
  });

  it("strips embedded base64 data-URI images and attachment links from markdown cells", () => {
    const nb = JSON.stringify({
      nbformat: 4,
      metadata: { kernelspec: { language: "python" } },
      cells: [
        {
          cell_type: "markdown",
          source: [
            "We tested ChatGPT:\n\n",
            "![Screenshot 2025-08-08.png]\n(data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAABi4AAAHSCAYAAABFW1V/AAAMTGIDQ1BJQ0MGUHjVZmlsZQAA" + "A".repeat(200) + ")\n",
            "![Chart](attachment:chart.png)",
          ],
        },
      ],
    });

    const md = parseIpynbSafely(nb, "demo.ipynb");
    expect(md).not.toContain("iVBORw0KGgo");
    expect(md).not.toContain("data:image/png;base64");
    expect(md).toContain("Embedded figure: Screenshot 2025-08-08.png");
    expect(md).toContain("Embedded figure: Chart");
  });

  it("rejects invalid JSON or non-notebook structures", () => {
    expect(() => parseIpynbSafely("{not valid json")).toThrow(/not valid JSON/i);
    expect(() => parseIpynbSafely('{"foo": "bar"}')).toThrow(/missing notebook cells/i);
    expect(() => parseIpynbSafely("[]")).toThrow(/root must be a JSON object/i);
  });
});
