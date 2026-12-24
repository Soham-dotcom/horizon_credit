import { describe, expect, it } from "vitest";
import {
  DEFAULT_LOCALE,
  isSupportedLocale,
  resolveLocale,
  SUPPORTED_LOCALES,
} from "@/lib/i18n/config";
import { loadLocaleMessages } from "@/lib/i18n/messages";

function collectLeafKeys(
  obj: Record<string, unknown>,
  prefix = "",
): string[] {
  const keys: string[] = [];
  for (const [key, value] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value !== null && typeof value === "object" && !Array.isArray(value)) {
      keys.push(...collectLeafKeys(value as Record<string, unknown>, path));
    } else {
      keys.push(path);
    }
  }
  return keys.sort();
}

describe("M1.4 Multilingual Infrastructure & Message Sets", () => {
  it("resolves preferred cookie and Accept-Language locales safely", () => {
    expect(SUPPORTED_LOCALES).toEqual(["en", "hi", "mr"]);
    expect(DEFAULT_LOCALE).toBe("en");

    expect(resolveLocale("hi")).toBe("hi");
    expect(resolveLocale("mr-IN")).toBe("mr");
    expect(resolveLocale("EN")).toBe("en");
    expect(resolveLocale("fr")).toBe("en");
    expect(resolveLocale(null, "mr-IN,mr;q=0.9,hi;q=0.8,en;q=0.7")).toBe("mr");
    expect(resolveLocale(null, "de-DE,fr;q=0.9")).toBe("en");
    expect(isSupportedLocale("mr")).toBe(true);
    expect(isSupportedLocale("gu")).toBe(false);
  });

  it("loads common and owner namespaces across en, hi, and mr without requiring review.json or finance.json", async () => {
    const enMessages = (await loadLocaleMessages("en")) as Record<
      string,
      unknown
    >;
    const hiMessages = (await loadLocaleMessages("hi")) as Record<
      string,
      unknown
    >;
    const mrMessages = (await loadLocaleMessages("mr")) as Record<
      string,
      unknown
    >;

    expect(enMessages.common).toBeDefined();
    expect(enMessages.owner).toBeDefined();
    expect(hiMessages.common).toBeDefined();
    expect(hiMessages.owner).toBeDefined();
    expect(mrMessages.common).toBeDefined();
    expect(mrMessages.owner).toBeDefined();

    const enCommonKeys = collectLeafKeys(
      enMessages.common as Record<string, unknown>,
    );
    const hiCommonKeys = collectLeafKeys(
      hiMessages.common as Record<string, unknown>,
    );
    const mrCommonKeys = collectLeafKeys(
      mrMessages.common as Record<string, unknown>,
    );

    expect(hiCommonKeys).toEqual(enCommonKeys);
    expect(mrCommonKeys).toEqual(enCommonKeys);

    const enOwnerKeys = collectLeafKeys(
      enMessages.owner as Record<string, unknown>,
    );
    const hiOwnerKeys = collectLeafKeys(
      hiMessages.owner as Record<string, unknown>,
    );
    const mrOwnerKeys = collectLeafKeys(
      mrMessages.owner as Record<string, unknown>,
    );

    expect(hiOwnerKeys).toEqual(enOwnerKeys);
    expect(mrOwnerKeys).toEqual(enOwnerKeys);
  });

  it("contains accurate Hindi and Marathi financial terminology (including कर्जदाता for lender)", async () => {
    for (const locale of SUPPORTED_LOCALES) {
      const messages = (await loadLocaleMessages(locale)) as Record<
        string,
        Record<string, unknown>
      >;
      for (const ns of ["common", "owner"] as const) {
        const keys = collectLeafKeys(messages[ns] ?? {});
        expect(keys.length).toBeGreaterThan(0);
      }
    }

    const hi = (await loadLocaleMessages("hi")) as {
      common: { values: { withheld: string } };
    };
    const mr = (await loadLocaleMessages("mr")) as {
      common: { values: { withheld: string } };
      owner: { upcomingSections: { share: string } };
    };

    expect(hi.common.values.withheld).toBe("साझा नहीं किया गया");
    expect(mr.common.values.withheld).toBe("शेअर केलेले नाही");
    expect(mr.owner.upcomingSections.share).toContain("कर्जदाता");
    expect(mr.owner.upcomingSections.share).not.toContain("कर्जदार ");
  });
});
