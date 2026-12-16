import { describe, it, expect } from "vitest";
import katex from "katex";
import {
  escapeHtml,
  sanitizeHeaderValue,
  sanitizeUrl,
  sanitizeHtmlStrict,
  validateContactPayload,
} from "@/lib/security";

describe("Security: sanitizeHtmlStrict (XSS & HTML Injection Defense)", () => {
  it("strips <script> tags and their inner code completely", () => {
    const out = sanitizeHtmlStrict('<p>Hello</p><script>alert("xss")</script><p>World</p>');
    expect(out).not.toContain("<script");
    expect(out).not.toContain("alert(");
    expect(out).toContain("<p>Hello</p>");
    expect(out).toContain("<p>World</p>");
  });

  it("strips inline event handlers (onerror, onclick, onmouseover) and dangerous elements", () => {
    const payloads = [
      '<img src="x" onerror="alert(1)">',
      '<svg onload="alert(1)"><circle /></svg>',
      '<iframe src="https://evil.example" srcdoc="<script>alert(1)</script>"></iframe>',
      '<div onclick="stealCookies()" onmouseover="evil()">Safe text</div>',
      '<form action="https://evil.example"><input name="pw" /><button>Go</button></form>',
      '<style>body { display: none; }</style><p>Keep</p>',
      '<object data="javascript:alert(1)"></object>',
    ];

    for (const payload of payloads) {
      const clean = sanitizeHtmlStrict(payload);
      expect(clean).not.toMatch(/<script|<svg|<iframe|<form|<style|<object|<embed|<input/i);
      expect(clean).not.toMatch(/\bon[a-z]+\s*=/i);
      expect(clean).not.toContain("alert(");
      expect(clean).not.toContain("stealCookies");
    }
  });

  it("neutralizes javascript:, vbscript:, data:, and obfuscated URLs in anchor hrefs", () => {
    const malicious = [
      '<a href="javascript:alert(1)">click</a>',
      '<a href="JaVaScRiPt:alert(1)">click</a>',
      '<a href="  java\tscript:alert(1)">click</a>',
      '<a href="vbscript:msgbox(1)">click</a>',
      '<a href="data:text/html,<script>alert(1)</script>">click</a>',
    ];

    for (const html of malicious) {
      const clean = sanitizeHtmlStrict(html);
      expect(clean).not.toMatch(/javascript:|vbscript:|data:/i);
      expect(clean).toContain('href="#"');
    }
  });

  it("preserves safe formatting, safe links, and enforces noopener noreferrer on _blank", () => {
    const safe =
      '<h2>Notes</h2><p><strong>Bold</strong> and <code>x = 1</code> <a href="https://purelearn.vigilance.rw" target="_blank">Docs</a></p>';
    const clean = sanitizeHtmlStrict(safe);
    expect(clean).toContain("<h2>Notes</h2>");
    expect(clean).toContain("<strong>Bold</strong>");
    expect(clean).toContain("<code>x = 1</code>");
    expect(clean).toContain('href="https://purelearn.vigilance.rw"');
    expect(clean).toContain('rel="noopener noreferrer"');
  });
});

describe("Security: sanitizeUrl (Open Redirect & Protocol Injection Defense)", () => {
  it("allows http, https, mailto, tel, relative paths, and anchors", () => {
    expect(sanitizeUrl("https://purelearn.vigilance.rw/app")).toBe("https://purelearn.vigilance.rw/app");
    expect(sanitizeUrl("mailto:support@purelearn.ai")).toBe("mailto:support@purelearn.ai");
    expect(sanitizeUrl("/app/notes")).toBe("/app/notes");
    expect(sanitizeUrl("#section-1")).toBe("#section-1");
  });

  it("blocks javascript:, data:, vbscript:, and protocol-relative // URLs", () => {
    expect(sanitizeUrl("javascript:alert(1)")).toBe("#");
    expect(sanitizeUrl("  \njavascript:void(0)")).toBe("#");
    expect(sanitizeUrl("data:text/html,<h1>phish</h1>")).toBe("#");
    expect(sanitizeUrl("vbscript:evil")).toBe("#");
    expect(sanitizeUrl("//evil.example/phish")).toBe("#");
  });
});

describe("Security: escapeHtml & sanitizeHeaderValue (Email/Header Injection Defense)", () => {
  it("escapes all HTML metacharacters", () => {
    const escaped = escapeHtml(`<script>alert("x" & 'y')</script>`);
    expect(escaped).not.toContain("<");
    expect(escaped).not.toContain(">");
    expect(escaped).toContain("&lt;script&gt;");
    expect(escaped).toContain("&quot;");
    expect(escaped).toContain("&#x27;");
  });

  it("strips CR/LF newlines and control chars to prevent SMTP/HTTP header injection", () => {
    const injected = "Alice\r\nBcc: victim@example.com\nSubject: Hacked";
    const cleaned = sanitizeHeaderValue(injected);
    expect(cleaned).not.toMatch(/[\r\n]/);
    expect(cleaned).toBe("Alice Bcc: victim@example.com Subject: Hacked");
  });
});

describe("Security: validateContactPayload", () => {
  it("accepts a valid payload and normalizes email", () => {
    const res = validateContactPayload({
      name: "Dr. Sarah Adeyemi",
      email: "SARAH@University.edu",
      topic: "Verification",
      message: "Requesting educator verification for my AI course.",
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.email).toBe("sarah@university.edu");
      expect(res.data.topic).toBe("Verification");
    }
  });

  it("rejects invalid emails, oversized messages, and unknown topics fall back to General", () => {
    expect(
      validateContactPayload({ name: "A", email: "bad-email", topic: "General", message: "Hello there" }).ok,
    ).toBe(false);

    expect(
      validateContactPayload({
        name: "Valid Name",
        email: "user@example.com",
        topic: "General",
        message: "x".repeat(4001),
      }).ok,
    ).toBe(false);

    const unknownTopic = validateContactPayload({
      name: "Valid Name",
      email: "user@example.com",
      topic: "<script>evil</script>",
      message: "Legitimate message body.",
    });
    expect(unknownTopic.ok).toBe(true);
    if (unknownTopic.ok) {
      expect(unknownTopic.data.topic).toBe("General");
    }
  });
});

describe("Security: KaTeX DoS & Trust Protection", () => {
  it("blocks \\href javascript injection when trust: false is enforced", () => {
    const rendered = katex.renderToString("\\href{javascript:alert(1)}{click}", {
      throwOnError: false,
      trust: false,
      maxExpand: 200,
    });
    expect(rendered).not.toContain("<a ");
    expect(rendered).not.toContain("href=");
  });

  it("prevents macro expansion bombs with maxExpand limit", () => {
    expect(() =>
      katex.renderToString("\\def\\a{\\a\\a}\\a", {
        throwOnError: true,
        trust: false,
        maxExpand: 200,
      }),
    ).toThrow();
  });
});
