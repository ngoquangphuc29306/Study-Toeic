// Characters a spreadsheet app (Excel, LibreOffice, Google Sheets) treats as
// the start of a formula when they lead a cell value.
const FORMULA_TRIGGER_CHARS = new Set(['=', '+', '-', '@', '\t', '\r']);

/**
 * Neutralizes CSV/Excel formula injection (CWE-1236): a value starting with a
 * formula-trigger character gets a leading apostrophe so spreadsheet apps
 * render it as literal text instead of evaluating it on open.
 */
export function sanitizeCellForSpreadsheet(value: string): string {
  if (value.length > 0 && FORMULA_TRIGGER_CHARS.has(value[0]!)) {
    return `'${value}`;
  }
  return value;
}
