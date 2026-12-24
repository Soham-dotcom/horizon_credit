/** Reads a typed percentage as basis points, or null when it is not allowed. */
export function parseRate(text: string): number | null {
  const value = text.trim();
  if (!/^\d{1,2}(\.\d{1,2})?$/.test(value)) {
    return null;
  }
  const bps = Math.round(Number(value) * 100);
  return bps <= 4000 ? bps : null;
}

export function parseTerm(text: string): number | null {
  const value = text.trim();
  const months = /^\d{1,3}$/.test(value) ? Number(value) : 0;
  return months >= 12 && months <= 120 ? months : null;
}
