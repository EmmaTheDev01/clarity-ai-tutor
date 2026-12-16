/**
 * PureLearn AI — Centralized Defensive Security Utilities
 *
 * Provides defense-in-depth against:
 *  - XSS / HTML / Script Injection (DOM-based allowlist HTML sanitizer)
 *  - Protocol-based Injection (javascript:, vbscript:, data: URL blocker)
 *  - Email / Header Injection (CR/LF stripping & HTML entity escaping)
 *  - Oversized / Malformed Payloads (strict contact & input validation)
 */

const ALLOWED_HTML_TAGS = new Set([
  "p",
  "br",
  "div",
  "span",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "del",
  "mark",
  "code",
  "pre",
  "blockquote",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "ul",
  "ol",
  "li",
  "a",
  "hr",
  "table",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
  "sub",
  "sup",
]);

/** Tags whose entire subtree (text + children) must be completely dropped */
const DROP_SUBTREE_TAGS = new Set([
  "script",
  "style",
  "iframe",
  "object",
  "embed",
  "applet",
  "svg",
  "math",
  "form",
  "input",
  "button",
  "textarea",
  "select",
  "meta",
  "link",
  "base",
  "template",
  "noscript",
]);

const ALLOWED_ATTRS_BY_TAG: Record<string, Set<string>> = {
  a: new Set(["href", "title", "target", "rel"]),
  code: new Set(["class"]),
  pre: new Set(["class"]),
  span: new Set(["class"]),
  div: new Set(["class"]),
  p: new Set(["class"]),
  td: new Set(["colspan", "rowspan"]),
  th: new Set(["colspan", "rowspan"]),
};

const SAFE_URL_PROTOCOLS = new Set(["http:", "https:", "mailto:", "tel:"]);

/**
 * Escapes HTML special characters to prevent HTML/XSS injection in templates & emails.
 */
export function escapeHtml(input: unknown): string {
  return String(input ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;")
    .replace(/\//g, "&#x2F;");
}

/**
 * Strips CR/LF and control characters to prevent SMTP/HTTP header injection.
 */
export function sanitizeHeaderValue(input: unknown, maxLength = 200): string {
  return String(input ?? "")
    .replace(/[\r\n\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

/**
 * Validates and normalizes a URL, blocking javascript:, vbscript:, data:, and
 * control-character/whitespace-obfuscated schemes. Returns "#" for unsafe URLs.
 */
export function sanitizeUrl(rawUrl: string | null | undefined): string {
  if (!rawUrl) return "#";
  // Strip ASCII control chars & leading/trailing whitespace used to bypass scheme checks
  const normalized = rawUrl.replace(/[\u0000-\u0020\u007F-\u009F]/g, "").trim();
  if (!normalized) return "#";

  // Block protocol-relative URLs (e.g. //evil.example) to prevent open redirects
  if (normalized.startsWith("//")) {
    return "#";
  }

  // Allow safe relative URLs and in-page anchors
  if (normalized.startsWith("#") || normalized.startsWith("/")) {
    return normalized;
  }

  try {
    const parsed = new URL(normalized, "https://purelearn.vigilance.rw");
    if (!SAFE_URL_PROTOCOLS.has(parsed.protocol.toLowerCase())) {
      return "#";
    }
    return normalized;
  } catch {
    return "#";
  }
}

/**
 * Strict DOM-based allowlist HTML sanitizer.
 * Uses DOMParser (inert document — never executes scripts or loads images during parse),
 * removes dangerous tags/subtrees, strips all event handlers (on*) and style/srcdoc attrs,
 * and validates all href URLs.
 */
export function sanitizeHtmlStrict(dirtyHtml: string): string {
  if (!dirtyHtml) return "";

  if (typeof DOMParser === "undefined") {
    // Fallback for non-DOM environments: escape everything
    return escapeHtml(dirtyHtml);
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(dirtyHtml, "text/html");

  const sanitizeNode = (node: Node): void => {
    const children = Array.from(node.childNodes);

    for (const child of children) {
      if (child.nodeType === Node.COMMENT_NODE) {
        child.parentNode?.removeChild(child);
        continue;
      }

      if (child.nodeType === Node.ELEMENT_NODE) {
        const el = child as Element;
        const tag = el.tagName.toLowerCase();

        // Completely drop executable/embedded subtrees
        if (DROP_SUBTREE_TAGS.has(tag)) {
          el.parentNode?.removeChild(el);
          continue;
        }

        // Recursively sanitize children first
        sanitizeNode(el);

        // If tag is not in allowlist, unwrap its sanitized children
        if (!ALLOWED_HTML_TAGS.has(tag)) {
          const parent = el.parentNode;
          if (parent) {
            while (el.firstChild) {
              parent.insertBefore(el.firstChild, el);
            }
            parent.removeChild(el);
          }
          continue;
        }

        // Strip all attributes except explicitly allowed ones for this tag
        const allowedAttrs = ALLOWED_ATTRS_BY_TAG[tag] ?? new Set<string>();
        for (const attr of Array.from(el.attributes)) {
          const attrName = attr.name.toLowerCase();
          if (
            attrName.startsWith("on") ||
            attrName === "style" ||
            attrName === "srcdoc" ||
            !allowedAttrs.has(attrName)
          ) {
            el.removeAttribute(attr.name);
            continue;
          }

          if (attrName === "href") {
            const safeHref = sanitizeUrl(attr.value);
            if (safeHref === "#") {
              el.setAttribute("href", "#");
            } else {
              el.setAttribute("href", safeHref);
            }
          }
        }

        // Harden external links against tabnabbing
        if (tag === "a" && el.getAttribute("target") === "_blank") {
          el.setAttribute("rel", "noopener noreferrer");
        }
      }
    }
  };

  sanitizeNode(doc.body);
  return doc.body.innerHTML;
}

const VALID_TOPICS = new Set(["General", "Verification", "Partnerships", "Technical"]);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export interface ValidatedContactPayload {
  name: string;
  email: string;
  topic: string;
  message: string;
}

/**
 * Strictly validates and sanitizes contact form payloads before email dispatch.
 */
export function validateContactPayload(raw: unknown):
  | { ok: true; data: ValidatedContactPayload }
  | { ok: false; error: string } {
  if (!raw || typeof raw !== "object") {
    return { ok: false, error: "Invalid request payload." };
  }

  const obj = raw as Record<string, unknown>;
  const name = sanitizeHeaderValue(obj.name, 120);
  const email = sanitizeHeaderValue(obj.email, 254).toLowerCase();
  const rawTopic = sanitizeHeaderValue(obj.topic, 40);
  const topic = VALID_TOPICS.has(rawTopic) ? rawTopic : "General";
  const message = String(obj.message ?? "")
    .replace(/\u0000/g, "")
    .trim();

  if (name.length < 2) {
    return { ok: false, error: "Please provide a valid name (at least 2 characters)." };
  }
  if (!EMAIL_RE.test(email)) {
    return { ok: false, error: "Please provide a valid email address." };
  }
  if (message.length < 5) {
    return { ok: false, error: "Message is too short." };
  }
  if (message.length > 4000) {
    return { ok: false, error: "Message exceeds maximum length of 4,000 characters." };
  }

  return { ok: true, data: { name, email, topic, message } };
}
