import React, { useDeferredValue, useMemo, useState } from "react";
import { Eye, EyeOff } from "lucide-react";

/**
 * Returns true if the input contains Markdown formatting tokens
 * (headings, bold, italic, inline code, bullet/numbered lists, or blockquotes).
 */
export function hasMarkdownFormatting(text: string): boolean {
  if (!text) return false;
  return /(^|\n)\s*(#{1,6}\s+|[-*+]\s+|\d+\.\s+|>\s+)|\*\*[^*\n]+\*\*|\*[^*\n]+\*|`[^`\n]+`/.test(
    text,
  );
}

/**
 * Pure-React inline Markdown parser (zero dangerouslySetInnerHTML, zero raw HTML parsing).
 * Supports **bold**, *italic*, and `inline code`. Any HTML/script tags are escaped by React
 * as inert literal text so malicious payloads can never execute.
 */
export function renderSafeInlineMarkdown(line: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const tokenRegex = /(\*\*([^*\n]+)\*\*|\*([^*\n]+)\*|`([^`\n]+)`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = tokenRegex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(line.slice(lastIndex, match.index));
    }
    if (match[2] !== undefined) {
      nodes.push(
        <strong key={`${keyPrefix}-b-${idx++}`} className="font-semibold text-foreground">
          {match[2]}
        </strong>,
      );
    } else if (match[3] !== undefined) {
      nodes.push(
        <em key={`${keyPrefix}-i-${idx++}`} className="italic">
          {match[3]}
        </em>,
      );
    } else if (match[4] !== undefined) {
      nodes.push(
        <code
          key={`${keyPrefix}-c-${idx++}`}
          className="rounded bg-muted px-1 py-0.5 font-mono text-[11px] text-foreground"
        >
          {match[4]}
        </code>,
      );
    }
    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < line.length) {
    nodes.push(line.slice(lastIndex));
  }

  return nodes;
}

/**
 * Pure-React block Markdown renderer for chat input preview.
 * Safely formats #, ##, ###, #### headings, bullet lists, numbered lists,
 * blockquotes, and inline **bold**, *italic*, `code` with zero HTML injection surface.
 */
export const SafeChatInputPreview = React.memo(function SafeChatInputPreview({ text }: { text: string }) {
  const [collapsed, setCollapsed] = useState(false);
  const deferredText = useDeferredValue(text);

  const show = useMemo(() => hasMarkdownFormatting(deferredText), [deferredText]);

  const blocks = useMemo(() => {
    if (!show) return [];
    const lines = deferredText.split("\n");
    const out: React.ReactNode[] = [];
    let i = 0;

    while (i < lines.length) {
      const raw = lines[i];
      const trimmed = raw.trim();

      if (!trimmed) {
        i++;
        continue;
      }

      // Headings: #, ##, ###, ####
      const headingMatch = trimmed.match(/^(#{1,6})\s+(.+)$/);
      if (headingMatch) {
        const level = headingMatch[1].length;
        const content = renderSafeInlineMarkdown(headingMatch[2], `h-${i}`);
        const sizeClass =
          level === 1
            ? "text-sm font-bold text-foreground"
            : level === 2
              ? "text-[13px] font-bold text-foreground"
              : "text-xs font-semibold text-foreground";
        out.push(
          <div key={`h-${i}`} className={`${sizeClass} mt-1.5 first:mt-0`}>
            {content}
          </div>,
        );
        i++;
        continue;
      }

      // Blockquote: > ...
      if (trimmed.startsWith("> ")) {
        out.push(
          <blockquote
            key={`q-${i}`}
            className="border-l-2 border-border pl-2.5 text-xs text-muted-foreground italic"
          >
            {renderSafeInlineMarkdown(trimmed.slice(2), `q-${i}`)}
          </blockquote>,
        );
        i++;
        continue;
      }

      // Bullet list: - item / * item
      if (/^[-*+]\s+/.test(trimmed)) {
        const items: React.ReactNode[] = [];
        const startIdx = i;
        while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
          const itemText = lines[i].trim().replace(/^[-*+]\s+/, "");
          items.push(
            <li key={`ul-${i}`} className="leading-snug">
              {renderSafeInlineMarkdown(itemText, `uli-${i}`)}
            </li>,
          );
          i++;
        }
        out.push(
          <ul key={`ul-grp-${startIdx}`} className="list-disc pl-4 space-y-0.5 text-xs text-foreground/90">
            {items}
          </ul>,
        );
        continue;
      }

      // Numbered list: 1. item
      if (/^\d+\.\s+/.test(trimmed)) {
        const items: React.ReactNode[] = [];
        const startIdx = i;
        while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
          const itemText = lines[i].trim().replace(/^\d+\.\s+/, "");
          items.push(
            <li key={`ol-${i}`} className="leading-snug">
              {renderSafeInlineMarkdown(itemText, `oli-${i}`)}
            </li>,
          );
          i++;
        }
        out.push(
          <ol key={`ol-grp-${startIdx}`} className="list-decimal pl-4 space-y-0.5 text-xs text-foreground/90">
            {items}
          </ol>,
        );
        continue;
      }

      // Regular paragraph line
      out.push(
        <p key={`p-${i}`} className="text-xs text-foreground/90 leading-relaxed break-words">
          {renderSafeInlineMarkdown(raw, `p-${i}`)}
        </p>,
      );
      i++;
    }

    return out;
  }, [show, text]);

  if (!show) return null;

  return (
    <div className="mb-2 rounded-xl border border-border/70 bg-elevated/60 px-3 py-2 text-left">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          Formatted preview
        </span>
        <button
          type="button"
          onClick={() => setCollapsed((prev) => !prev)}
          className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition"
        >
          {collapsed ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
          {collapsed ? "Show" : "Hide"}
        </button>
      </div>
      {!collapsed && (
        <div className="mt-1.5 max-h-36 overflow-y-auto overflow-x-hidden space-y-1 pr-1 [scrollbar-width:thin] [&::-webkit-scrollbar]:w-1">
          {blocks}
        </div>
      )}
    </div>
  );
});
