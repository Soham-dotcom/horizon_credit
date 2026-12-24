import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  AccessDeniedState,
  APP_ROUTES,
  Button,
  CurrencyAmount,
  DisclosableCurrency,
  EmptyState,
  ErrorState,
  FormattedDate,
  FormattedMonth,
  isNavItemActive,
  LanguageSwitcher,
  LoadingState,
  restorePendingLanguageFocus,
  SelectField,
  SourceIdentifier,
  TextareaField,
  TextInput,
} from "@/components/shared";
import {
  invalidValue,
  missingValue,
  presentValue,
  withheldValue,
} from "@/lib/contracts";
import {
  formatCompactInrFromPaise,
  formatInrFromPaise,
  formatIsoDate,
  formatMonthKey,
  formatReportingPeriod,
} from "@/lib/format";
import type { AppLocale } from "@/lib/i18n/config";
import { loadLocaleMessages } from "@/lib/i18n/messages";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh: vi.fn(),
  }),
  usePathname: () => "/owner",
}));

async function renderWithLocale(locale: AppLocale, node: ReactNode) {
  const messages = await loadLocaleMessages(locale);
  return renderToStaticMarkup(
    <NextIntlClientProvider
      locale={locale}
      messages={messages}
      timeZone="Asia/Kolkata"
    >
      {node}
    </NextIntlClientProvider>,
  );
}

describe("M1.5 Indian Currency & Date Formatting", () => {
  it("formats integer paise accurately with Indian lakh/crore grouping and negative signs", () => {
    expect(formatInrFromPaise(0)).toBe("₹0");
    expect(formatInrFromPaise(0, { fractionDigits: "always" })).toBe("₹0.00");
    expect(formatInrFromPaise(1)).toBe("₹0.01");
    expect(formatInrFromPaise(46711067)).toBe("₹4,67,110.67");
    expect(formatInrFromPaise(1057747339)).toBe("₹1,05,77,473.39");
    expect(formatInrFromPaise(6557806250)).toBe("₹6,55,78,062.50");
    expect(formatInrFromPaise(532764000)).toBe("₹53,27,640");
    expect(formatInrFromPaise(532764000, { fractionDigits: "always" })).toBe(
      "₹53,27,640.00",
    );
    expect(formatInrFromPaise(-11445820)).toBe("−₹1,14,458.20");
    expect(formatInrFromPaise(-135543316)).toBe("−₹13,55,433.16");

    expect(() => formatInrFromPaise(467110.67)).toThrow();
  });

  it("uses deterministic BigInt half-up rounding at positive and negative lakh/crore boundaries", () => {
    expect(formatCompactInrFromPaise(0, "en")).toBe("₹0");
    expect(formatCompactInrFromPaise(450000000, "en")).toBe("₹45 lakh");
    expect(formatCompactInrFromPaise(450000000, "hi")).toBe("₹45 लाख");
    expect(formatCompactInrFromPaise(450000000, "mr")).toBe("₹45 लाख");

    expect(formatCompactInrFromPaise(6557806250, "en")).toBe("₹6.56 crore");
    expect(formatCompactInrFromPaise(6557806250, "hi")).toBe("₹6.56 करोड़");
    expect(formatCompactInrFromPaise(6557806250, "mr")).toBe("₹6.56 कोटी");

    // Exact IEEE-754 failure boundary: 1.005 lakh = 10,050,000 paise -> ₹1.01 lakh
    expect(formatCompactInrFromPaise(10050000, "en", 2)).toBe("₹1.01 lakh");
    expect(formatCompactInrFromPaise(-10050000, "en", 2)).toBe("−₹1.01 lakh");
    expect(formatCompactInrFromPaise(10049999, "en", 2)).toBe("₹1 lakh");
    expect(formatCompactInrFromPaise(-10049999, "en", 2)).toBe("−₹1 lakh");

    // Exact crore half-up boundary: 1.005 crore = 1,005,000,000 paise -> ₹1.01 crore
    expect(formatCompactInrFromPaise(1005000000, "en", 2)).toBe("₹1.01 crore");
    expect(formatCompactInrFromPaise(-1005000000, "mr", 2)).toBe("−₹1.01 कोटी");
    expect(formatCompactInrFromPaise(1004999999, "en", 2)).toBe("₹1 crore");

    // 99.995 lakh rounds up cleanly to 1 crore rather than "₹100 lakh"
    expect(formatCompactInrFromPaise(999950000, "en", 2)).toBe("₹1 crore");
    expect(formatCompactInrFromPaise(-999950000, "hi", 2)).toBe("−₹1 करोड़");
  });

  it("formats UTC calendar dates and month keys consistently across locales", () => {
    expect(formatIsoDate("2025-12-06", "en")).toContain("2025");
    expect(formatIsoDate("2025-12-06", "en")).toContain("6");
    expect(formatIsoDate("2025-12-06", "hi")).toContain("2025");
    expect(formatIsoDate("2025-12-06", "mr")).toContain("2025");

    expect(formatMonthKey("2026-11", "en")).toContain("2026");
    expect(formatMonthKey("2026-11", "hi")).toContain("2026");
    expect(formatMonthKey("2026-11", "mr")).toContain("2026");

    const periodLabel = formatReportingPeriod(
      {
        startDate: "2025-12-01",
        endDate: "2026-11-30",
        cutoffDate: "2026-11-30",
      },
      "en",
    );
    expect(periodLabel).toContain("2025");
    expect(periodLabel).toContain("2026");
  });
});

describe("M1.5 Shared UI Components, Accessibility & Language Preservation", () => {
  it("renders zero distinctly from withheld, missing, and invalid values across locales", async () => {
    for (const locale of ["en", "hi", "mr"] as const) {
      const zeroHtml = await renderWithLocale(
        locale,
        <DisclosableCurrency field={presentValue(0)} />,
      );
      const withheldHtml = await renderWithLocale(
        locale,
        <DisclosableCurrency field={withheldValue("customer_detail")} />,
      );
      const missingHtml = await renderWithLocale(
        locale,
        <DisclosableCurrency field={missingValue()} />,
      );
      const invalidHtml = await renderWithLocale(
        locale,
        <DisclosableCurrency
          field={invalidValue("VOUCHER_IMBALANCE", "Unreconciled")}
        />,
      );

      expect(zeroHtml).toContain("₹0");
      expect(withheldHtml).not.toContain("₹0");
      expect(missingHtml).not.toContain("₹0");
      expect(invalidHtml).not.toContain("₹0");
      expect(withheldHtml).not.toEqual(missingHtml);
      expect(missingHtml).not.toEqual(invalidHtml);
    }
  });

  it("preserves financial amounts and source identifiers verbatim across en, hi, and mr", async () => {
    const snippet = (
      <div>
        <SourceIdentifier value="SGP/2512/0001" />
        <SourceIdentifier value="RC-0001" />
        <CurrencyAmount paise={46711067} />
        <FormattedDate isoDate="2025-12-06" />
        <FormattedMonth monthKey="2026-01" />
      </div>
    );

    for (const locale of ["en", "hi", "mr"] as const) {
      const html = await renderWithLocale(locale, snippet);
      expect(html).toContain("SGP/2512/0001");
      expect(html).toContain("RC-0001");
      expect(html).toContain("₹4,67,110.67");
      expect(html).toContain('translate="no"');
      expect(html).toContain('dateTime="2025-12-06"');
      expect(html).toContain('dateTime="2026-01"');
    }
  });

  it("restores keyboard focus to the selected language button only after transition completes", async () => {
    const switcherHtml = await renderWithLocale("mr", <LanguageSwitcher />);
    expect(switcherHtml).toContain('lang="mr" aria-pressed="true"');
    expect(switcherHtml).not.toContain("disabled=");

    const enFocus = vi.fn();
    const hiFocus = vi.fn();
    const mrFocus = vi.fn();
    const buttons = {
      en: { focus: enFocus },
      hi: { focus: hiFocus },
      mr: { focus: mrFocus },
    };

    // Initial page load (no user switch pending) must not steal focus
    const pendingRef: { current: AppLocale | null } = { current: null };
    expect(restorePendingLanguageFocus("en", false, pendingRef, buttons)).toBe(
      false,
    );
    expect(enFocus).not.toHaveBeenCalled();

    // User activates Marathi button: while transition is pending or old locale still active, wait
    pendingRef.current = "mr";
    expect(restorePendingLanguageFocus("en", true, pendingRef, buttons)).toBe(
      false,
    );
    expect(restorePendingLanguageFocus("mr", true, pendingRef, buttons)).toBe(
      false,
    );
    expect(mrFocus).not.toHaveBeenCalled();
    expect(pendingRef.current).toBe("mr");

    // Once activeLocale === "mr" and isPending === false, focus is restored and ref cleared
    expect(restorePendingLanguageFocus("mr", false, pendingRef, buttons)).toBe(
      true,
    );
    expect(mrFocus).toHaveBeenCalledTimes(1);
    expect(pendingRef.current).toBeNull();
  });

  it("renders accessible state panels, buttons, and form controls with ARIA bindings", async () => {
    const html = await renderWithLocale(
      "hi",
      <div>
        <LoadingState />
        <EmptyState />
        <ErrorState />
        <AccessDeniedState />
        <Button isLoading loadingLabel="लोड हो रहा है">
          जमा करें
        </Button>
        <TextInput
          id="rate-input"
          label="वार्षिक ब्याज दर"
          hint="0 से 40 प्रतिशत"
          error="मान्य दर दर्ज करें"
        />
        <SelectField
          id="sort-select"
          label="क्रम"
          options={[{ value: "older", label: "60 दिनों से अधिक बकाया" }]}
        />
        <TextareaField id="note-field" label="टिप्पणी" />
      </div>,
    );

    expect(html).toContain('role="status"');
    expect(html).toContain('role="alert"');
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain('for="rate-input"');
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('aria-describedby="rate-input-hint rate-input-error"');
    expect(html).toContain("साझा नहीं किया गया");
  });

  it("matches owner and lender agreed routes cleanly", () => {
    expect(APP_ROUTES.workspace).toBe("/");
    expect(APP_ROUTES.owner.home).toBe("/owner");
    expect(APP_ROUTES.owner.loan).toBe("/owner/loan");
    expect(APP_ROUTES.lender.review).toBe("/review");

    expect(isNavItemActive("/", { href: "/", exact: true })).toBe(true);
    expect(isNavItemActive("/owner", { href: "/", exact: true })).toBe(false);
    expect(isNavItemActive("/owner/loan", { href: "/owner" })).toBe(true);
    expect(
      isNavItemActive("/owner/loan", { href: "/owner", exact: true }),
    ).toBe(false);
  });
});
