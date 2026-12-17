import type { Row, SheetData } from "write-excel-file/browser";

export type ExcelCellValue = string | number | boolean | null | undefined;

export interface ExcelSheetInput {
  name: string;
  headers: string[];
  rows: ExcelCellValue[][];
}

const sanitizeSheetName = (name: string): string => {
  const cleaned = String(name || "Sheet1")
    .replace(/[:\\/?*[\]]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 31);
  return cleaned || "Sheet1";
};

const ensureXlsxExtension = (filename: string): string => {
  const base = String(filename || "export")
    .replace(/\.(csv|md|txt|json|png)$/i, "")
    .trim();
  return base.toLowerCase().endsWith(".xlsx") ? base : `${base}.xlsx`;
};

const toSafeCell = (val: ExcelCellValue) => {
  if (val === null || val === undefined) {
    return { type: String, value: "" };
  }
  if (typeof val === "number" && Number.isFinite(val)) {
    return { type: Number, value: val };
  }
  if (typeof val === "boolean") {
    return { type: Boolean, value: val };
  }
  const str = String(val);
  // Neutralize Excel formula injection if untrusted text starts with =, +, -, @
  const safeStr = /^[=+\-@]/.test(str) ? `'${str}` : str;
  return {
    type: String,
    value: safeStr,
    wrap: safeStr.length > 48 || safeStr.includes("\n"),
  };
};

const buildSheetPayload = (headers: string[], rows: ExcelCellValue[][]) => {
  const headerRow: Row = headers.map((h) => ({
    type: String,
    value: String(h),
    fontWeight: "bold",
    backgroundColor: "#F4F4F5",
    color: "#09090B",
  }));

  const dataRows: Row[] = rows.map((row) =>
    headers.map((_, colIdx) => toSafeCell(row[colIdx])),
  );

  const sheetData: SheetData = [headerRow, ...dataRows];

  const columns = headers.map((header, colIdx) => {
    let maxLen = String(header).length;
    for (const row of rows) {
      const raw = row[colIdx];
      if (raw !== null && raw !== undefined) {
        const firstLine = String(raw).split("\n")[0] || "";
        if (firstLine.length > maxLen) maxLen = firstLine.length;
      }
    }
    return { width: Math.min(56, Math.max(14, maxLen + 3)) };
  });

  return { sheetData, columns };
};

/**
 * Exports a single table as a styled .xlsx Excel workbook (lazy-loaded).
 */
export async function exportToExcel(
  filename: string,
  headers: string[],
  rows: ExcelCellValue[][],
  sheetName: string = "Data",
): Promise<string> {
  const { default: writeXlsxFile } = await import("write-excel-file/browser");
  const finalName = ensureXlsxExtension(filename);
  const { sheetData, columns } = buildSheetPayload(headers, rows);

  await writeXlsxFile(sheetData, {
    columns,
    sheet: sanitizeSheetName(sheetName),
    fileName: finalName,
    stickyRowsCount: 1,
  });

  return finalName;
}

/**
 * Exports multiple sheets into one styled .xlsx Excel workbook (lazy-loaded).
 */
export async function exportMultiSheetExcel(
  filename: string,
  sheets: ExcelSheetInput[],
): Promise<string> {
  const { default: writeXlsxFile } = await import("write-excel-file/browser");
  const finalName = ensureXlsxExtension(filename);
  const validSheets = sheets.length > 0 ? sheets : [{ name: "Data", headers: ["Info"], rows: [] }];

  const payloads = validSheets.map((s) => buildSheetPayload(s.headers, s.rows));

  await writeXlsxFile(
    payloads.map((p) => p.sheetData),
    {
      columns: payloads.map((p) => p.columns),
      sheets: validSheets.map((s) => sanitizeSheetName(s.name)),
      fileName: finalName,
      stickyRowsCount: 1,
    },
  );

  return finalName;
}
