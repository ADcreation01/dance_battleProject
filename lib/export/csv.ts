// PAY-3: a CSV the organizer can open in Excel or Google Sheets.

export type Cell = string | number | null | undefined;

/**
 * Quotes a cell when needed. A cell that starts with = + - or @ is prefixed with an apostrophe so
 * a spreadsheet cannot run it as a formula (a dancer's name is typed by the dancer).
 */
export function csvCell(value: Cell): string {
  if (value === null || value === undefined) return "";
  let text = String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(rows: readonly (readonly Cell[])[]): string {
  return rows.map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

/** Starts a download in the browser. Excel needs the byte order mark to read ₹ and accents. */
export function downloadCsv(filename: string, rows: readonly (readonly Cell[])[]) {
  const blob = new Blob(["﻿", toCsv(rows)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
