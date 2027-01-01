// Decimal preview only. Keep at most 15 digits before conversion to Number.
export function parseAmount(raw: string): number | null {
  const text = raw.trim();
  if (!/^[+-]?(?:\d{1,15}(?:\.\d{1,6})?|\.\d{1,6})$/.test(text)) return null;
  if (text.replace(/\D/g, "").length > 15) return null;
  const value = Number(text);
  return value === 0 ? 0 : value;
}
