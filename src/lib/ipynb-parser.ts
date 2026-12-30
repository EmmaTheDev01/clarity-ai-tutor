/**
 * Secure Jupyter Notebook (.ipynb) parser.
 *
 * Security guarantees:
 * - Strictly parses JSON without executing code or evaluating scripts.
 * - Enforces byte, cell-count, per-output, and total-output size limits to prevent DoS / memory exhaustion.
 * - Completely drops dangerous output MIME types (text/html, application/javascript, image/svg+xml, raw base64 blobs).
 * - Sanitizes markdown cells to strip raw HTML tags (<script>, <iframe>, <object>, <embed>, <style>),
 *   inline event handlers (on*=), and javascript:/vbscript:/data: URIs.
 * - Sanitizes code fence language identifiers and escapes embedded triple-backticks so code cells
 *   cannot break out of markdown code blocks.
 */

export const MAX_IPYNB_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_CELLS = 300;
const MAX_OUTPUT_CHARS = 2000;
const MAX_TOTAL_CHARS = 120_000;

export function isIpynbFile(file: { name: string; type?: string }): boolean {
  const name = (file.name || "").toLowerCase();
  const type = (file.type || "").toLowerCase();
  return name.endsWith(".ipynb") || type === "application/x-ipynb+json";
}

function joinSource(source: unknown): string {
  if (typeof source === "string") return source;
  if (Array.isArray(source)) {
    return source
      .filter((item): item is string => typeof item === "string")
      .join("");
  }
  return "";
}

function sanitizeLanguageTag(raw: unknown): string {
  if (typeof raw !== "string") return "python";
  const cleaned = raw.trim().toLowerCase().replace(/[^a-z0-9_+-]/g, "");
  return cleaned || "python";
}

/**
 * Strips potentially dangerous raw HTML & script vectors from notebook markdown cells
 * while preserving clean educational markdown, LaTeX math, headings, and lists.
 */
function sanitizeNotebookMarkdown(md: string): string {
  return md
    // Strip embedded base64 data-URI images (including multi-line wrapped links) so raw base64 never floods notes
    .replace(
      /!\[([^\]]*)\]\s*\(\s*data:image\/[a-zA-Z0-9.+-]+;base64,[A-Za-z0-9+/=\s]+\)/gi,
      (_match, alt: string) => `\n> *Embedded figure: ${(alt || "Image").trim()}*\n`,
    )
    // Strip Jupyter attachment: image links that cannot resolve outside the notebook file
    .replace(
      /!\[([^\]]*)\]\s*\(\s*attachment:[^)]+\)/gi,
      (_match, alt: string) => `\n> *Embedded figure: ${(alt || "Image").trim()}*\n`,
    )
    // Strip any stray raw base64 image data URIs
    .replace(/data:image\/[a-zA-Z0-9.+-]+;base64,[A-Za-z0-9+/=\s]{60,}/gi, "[Embedded image omitted]")
    // Strip script, iframe, object, embed, style, form tags and their inner contents
    .replace(/<(script|iframe|object|embed|style|form)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<(script|iframe|object|embed|style|form)\b[^>]*\/?>/gi, "")
    // Strip inline event handlers (onclick=, onerror=, onload=, etc.)
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    // Neutralize javascript:, vbscript:, data:text/html URIs
    .replace(/\b(?:javascript|vbscript)\s*:/gi, "blocked:")
    .replace(/\bdata\s*:\s*text\/html/gi, "blocked:text/html")
    // Strip remaining raw HTML tags while keeping LaTeX inequalities like x < y
    .replace(/<\/?[a-z][a-z0-9-]*(?:\s+[^>]*)?>/gi, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Escapes any triple backticks inside code/output so content cannot break out of fenced blocks.
 */
function escapeCodeFence(code: string): string {
  return code.replace(/```/g, "`\u200B``");
}

function extractSafeCellOutputs(outputs: unknown): string {
  if (!Array.isArray(outputs) || outputs.length === 0) return "";
  const safeParts: string[] = [];

  for (const out of outputs) {
    if (!out || typeof out !== "object") continue;
    const record = out as Record<string, unknown>;
    const outputType = record.output_type;

    if (outputType === "stream") {
      const text = joinSource(record.text).trim();
      if (text) safeParts.push(text);
    } else if (outputType === "execute_result" || outputType === "display_data") {
      const data = record.data;
      if (data && typeof data === "object" && !Array.isArray(data)) {
        const mimeMap = data as Record<string, unknown>;
        // ONLY extract text/plain — intentionally ignore text/html, application/javascript,
        // image/svg+xml, and giant base64 image payloads for security and size hygiene.
        const plain = joinSource(mimeMap["text/plain"]).trim();
        if (plain) safeParts.push(plain);
      }
    } else if (outputType === "error") {
      const ename = typeof record.ename === "string" ? record.ename : "Error";
      const evalue = typeof record.evalue === "string" ? record.evalue : "";
      safeParts.push(`${ename}: ${evalue}`.trim());
    }
  }

  if (safeParts.length === 0) return "";
  let combined = safeParts.join("\n").trim();
  if (combined.length > MAX_OUTPUT_CHARS) {
    combined = `${combined.slice(0, MAX_OUTPUT_CHARS)}\n… [output truncated]`;
  }
  return combined;
}

/**
 * Safely parses raw `.ipynb` JSON text into clean, study-ready Markdown.
 * Throws an Error if the file is oversized or not a valid Jupyter Notebook JSON structure.
 */
export function parseIpynbSafely(rawJson: string, fileName = "notebook.ipynb"): string {
  if (typeof rawJson !== "string" || !rawJson.trim()) {
    throw new Error("The uploaded .ipynb file is empty.");
  }

  if (rawJson.length > MAX_IPYNB_BYTES) {
    throw new Error("Jupyter Notebook exceeds the 10 MB size limit for safe parsing.");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error("Invalid .ipynb file: content is not valid JSON.");
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Invalid .ipynb file: root must be a JSON object.");
  }

  const nb = parsed as Record<string, unknown>;
  // Support nbformat v4 (top-level cells) and legacy v3 (worksheets[0].cells)
  let rawCells: unknown = nb.cells;
  if (!Array.isArray(rawCells) && Array.isArray(nb.worksheets) && nb.worksheets[0]) {
    const firstSheet = nb.worksheets[0] as Record<string, unknown>;
    rawCells = firstSheet?.cells;
  }

  if (!Array.isArray(rawCells)) {
    throw new Error("Invalid .ipynb file: missing notebook cells array.");
  }

  const metadata = (nb.metadata && typeof nb.metadata === "object" ? nb.metadata : {}) as Record<
    string,
    unknown
  >;
  const kernelspec = (
    metadata.kernelspec && typeof metadata.kernelspec === "object" ? metadata.kernelspec : {}
  ) as Record<string, unknown>;
  const langInfo = (
    metadata.language_info && typeof metadata.language_info === "object"
      ? metadata.language_info
      : {}
  ) as Record<string, unknown>;

  const language = sanitizeLanguageTag(kernelspec.language || langInfo.name || "python");
  const title = fileName.replace(/\.ipynb$/i, "");

  const sections: string[] = [
    `# ${title}`,
    `*Jupyter Notebook (${language} • ${rawCells.length} cell${rawCells.length === 1 ? "" : "s"})*`,
  ];

  const cellsToProcess = rawCells.slice(0, MAX_CELLS);
  let totalChars = sections.join("\n\n").length;
  let codeCellIdx = 0;

  for (const cell of cellsToProcess) {
    if (totalChars >= MAX_TOTAL_CHARS) {
      sections.push("*… Remaining notebook cells truncated for size.*");
      break;
    }
    if (!cell || typeof cell !== "object" || Array.isArray(cell)) continue;

    const c = cell as Record<string, unknown>;
    const cellType = typeof c.cell_type === "string" ? c.cell_type : "";
    // v4 uses `source`, v3 code cells may use `input`
    const rawSource = joinSource(c.source ?? c.input);

    if (cellType === "markdown" || cellType === "heading") {
      const cleaned = sanitizeNotebookMarkdown(rawSource);
      if (cleaned) {
        sections.push(cleaned);
        totalChars += cleaned.length;
      }
    } else if (cellType === "code") {
      const trimmedCode = rawSource.trim();
      if (!trimmedCode) continue;
      codeCellIdx += 1;
      const safeCode = escapeCodeFence(trimmedCode);
      let block = `### Code Cell ${codeCellIdx}\n\`\`\`${language}\n${safeCode}\n\`\`\``;

      const safeOut = extractSafeCellOutputs(c.outputs);
      if (safeOut) {
        block += `\n**Output:**\n\`\`\`text\n${escapeCodeFence(safeOut)}\n\`\`\``;
      }
      sections.push(block);
      totalChars += block.length;
    } else if (cellType === "raw") {
      const trimmedRaw = rawSource.trim();
      if (trimmedRaw) {
        const block = `\`\`\`text\n${escapeCodeFence(trimmedRaw)}\n\`\`\``;
        sections.push(block);
        totalChars += block.length;
      }
    }
  }

  if (rawCells.length > MAX_CELLS) {
    sections.push(`*… Showing first ${MAX_CELLS} of ${rawCells.length} cells.*`);
  }

  return sections.join("\n\n");
}
