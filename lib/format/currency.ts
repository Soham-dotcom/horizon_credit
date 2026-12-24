import { SignedPaiseSchema } from "@/lib/contracts";
import type { AppLocale } from "@/lib/i18n/config";

export interface FormatInrOptions {
  /**
   * "auto" omits `.00` on exact whole-rupee amounts (e.g. `₹0`, `₹53,27,640`)
   * while showing 2 digits whenever paise are non-zero (`₹4,67,110.67`, `₹10.50`).
   * "always" always renders 2 decimal places (`₹0.00`, `₹53,27,640.00`).
   */
  readonly fractionDigits?: "auto" | "always";
  /**
   * Show explicit `+` prefix on strictly positive amounts.
   */
  readonly showPositiveSign?: boolean;
}

/**
 * Formats a non-negative integer string using Indian digit grouping (3, then pairs of 2).
 * Example: "65578062" -> "6,55,78,062"
 */
export function groupIndianIntegerDigits(digits: string): string {
  if (digits.length <= 3) {
    return digits;
  }
  const lastThree = digits.slice(-3);
  const leading = digits.slice(0, -3);
  const leadingGroups: string[] = [];
  for (let i = leading.length; i > 0; i -= 2) {
    leadingGroups.unshift(leading.slice(Math.max(0, i - 2), i));
  }
  return `${leadingGroups.join(",")},${lastThree}`;
}

/**
 * Deterministically formats integer paise as Indian Rupees (`₹`)
 * using exact integer arithmetic with zero floating-point rounding drift.
 * Negative amounts use Unicode minus `−₹` (e.g. `−₹1,14,458.20`).
 */
export function formatInrFromPaise(
  paise: number,
  options: FormatInrOptions = {},
): string {
  const validated = SignedPaiseSchema.parse(paise);
  const { fractionDigits = "auto", showPositiveSign = false } = options;

  const isNegative = validated < 0;
  const absPaise = BigInt(Math.abs(validated));
  const wholeRupees = absPaise / 100n;
  const remainderPaise = absPaise % 100n;

  const groupedRupees = groupIndianIntegerDigits(wholeRupees.toString());
  const shouldShowDecimals =
    fractionDigits === "always" || remainderPaise !== 0n;
  const decimalSuffix = shouldShowDecimals
    ? `.${remainderPaise.toString().padStart(2, "0")}`
    : "";

  const signPrefix = isNegative
    ? "−"
    : showPositiveSign && validated > 0
      ? "+"
      : "";

  return `${signPrefix}₹${groupedRupees}${decimalSuffix}`;
}

const COMPACT_UNITS: Record<
  AppLocale,
  { readonly lakh: string; readonly crore: string }
> = {
  en: { lakh: "lakh", crore: "crore" },
  hi: { lakh: "लाख", crore: "करोड़" },
  mr: { lakh: "लाख", crore: "कोटी" },
};

/**
 * Formats integer paise in compact Indian lakh / crore units
 * using deterministic BigInt half-up rounding (zero floating-point drift).
 * (1 lakh = 1,00,000 rupees = 10,000,000 paise;
 *  1 crore = 1,00,00,000 rupees = 1,000,000,000 paise).
 * Amounts under ₹1 lakh fall back to exact `formatInrFromPaise`.
 */
export function formatCompactInrFromPaise(
  paise: number,
  locale: AppLocale = "en",
  maxDecimals: 0 | 1 | 2 = 2,
): string {
  const validated = SignedPaiseSchema.parse(paise);
  const isNegative = validated < 0;
  const absPaise = isNegative ? -BigInt(validated) : BigInt(validated);
  const PAISE_PER_LAKH = 10_000_000n;
  const PAISE_PER_CRORE = 1_000_000_000n;

  if (absPaise < PAISE_PER_LAKH) {
    return formatInrFromPaise(validated);
  }

  const signPrefix = isNegative ? "−" : "";
  const units = COMPACT_UNITS[locale];
  const scaleFactor = 10n ** BigInt(maxDecimals);

  let isCrore = absPaise >= PAISE_PER_CRORE;
  let divisor = isCrore ? PAISE_PER_CRORE : PAISE_PER_LAKH;
  let roundedScaled = (absPaise * scaleFactor + divisor / 2n) / divisor;

  // Promote 100 lakh after half-up rounding to 1 crore
  if (!isCrore && roundedScaled >= 100n * scaleFactor) {
    isCrore = true;
    divisor = PAISE_PER_CRORE;
    roundedScaled = (absPaise * scaleFactor + divisor / 2n) / divisor;
  }

  const unitLabel = isCrore ? units.crore : units.lakh;
  const wholeUnits = groupIndianIntegerDigits(
    (roundedScaled / scaleFactor).toString(),
  );
  const fractionalUnits = roundedScaled % scaleFactor;

  if (maxDecimals === 0 || fractionalUnits === 0n) {
    return `${signPrefix}₹${wholeUnits} ${unitLabel}`;
  }

  const trimmedFraction = fractionalUnits
    .toString()
    .padStart(maxDecimals, "0")
    .replace(/0+$/, "");

  return `${signPrefix}₹${wholeUnits}.${trimmedFraction} ${unitLabel}`;
}
