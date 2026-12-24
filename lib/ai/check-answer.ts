const UNITS: readonly (readonly [RegExp, string])[] = [
  [/^\s*(lakhs?|लाख(?:ांचा|ांवर|ां)?)/i, "lakh"],
  [/^\s*(crores?|करोड़|करोड़|कोटी)/i, "crore"],
  [/^\s*(%|percent|per cent|प्रतिशत|टक्के)/i, "%"],
];

/** Numbers with their unit and sign, so ₹10.27 lakh never passes as ₹10.27 crore. */
function numbersIn(text: string): string[] {
  const western = text
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966))
    .replace(/[\u2060\u200b]/g, "");
  const found: string[] = [];
  for (const match of western.matchAll(/\d[\d,]*(?:\.\d+)?/g)) {
    const before = western.slice(0, match.index);
    const after = western.slice(match.index + match[0].length);
    const unit = UNITS.find(([pattern]) => pattern.test(after))?.[1] ?? "";
    const negative = /[−-]\s*₹\s*$/.test(before) ? "-" : "";
    const value = match[0].replace(/,/g, "");
    found.push(`${negative}${value.includes(".") ? value.replace(/\.?0+$/, "") : value}${unit}`);
  }
  return found;
}

const DECISION =
  /\b(approv|reject|declin|sanction)|should (not )?lend|मंज़?ूर|अस्वीकार|नामंजूर|स्वीकृत/i;

/**
 * Accepts the model's wording only if every number and company name already
 * appears in the checked answer. Returns the reason when it does not.
 */
export function problemWithAnswer(
  text: string,
  checked: string,
  companyNames: readonly string[],
): "length" | "number" | "name" | "decision" | null {
  if (text.length > 900) {
    return "length";
  }
  const allowed = new Set(numbersIn(checked));
  if (numbersIn(text).some((n) => !allowed.has(n))) {
    return "number";
  }
  const lower = text.toLowerCase();
  const known = checked.toLowerCase();
  for (const name of companyNames) {
    const first = name.toLowerCase().split(/\s+/)[0] ?? "";
    if (new RegExp(`(^|[^a-z])${first}([^a-z]|$)`).test(lower) && !known.includes(name.toLowerCase())) {
      return "name";
    }
  }
  return DECISION.test(text) && !DECISION.test(checked) ? "decision" : null;
}
