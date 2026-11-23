const FORMULA_PREFIXES = new Set(['=', '+', '-', '@', '\t', '\r']);

export function safeSpreadsheetText(value: string): string {
  return FORMULA_PREFIXES.has(value[0] ?? '') ? "'" + value : value;
}

export function csvCell(value: unknown): string {
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  const text = value == null ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value);
  // Spreadsheet apps can strip leading zeros even from quoted CSV fields.
  const safeText = /^0\d+$/.test(text) ? "'" + text : safeSpreadsheetText(text);
  return '"' + safeText.replaceAll('"', '""') + '"';
}

export function spreadsheetCell(value: unknown): { type: 'Number' | 'String'; text: string } {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return { type: 'Number', text: String(value) };
  }
  const text = value == null ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value);
  return { type: 'String', text: safeSpreadsheetText(text) };
}
