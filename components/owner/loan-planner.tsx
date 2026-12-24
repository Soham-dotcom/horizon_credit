"use client";

import { useLocale, useTranslations } from "next-intl";
import { type FormEvent, useState } from "react";
import { Button, CurrencyAmount, TextInput } from "@/components/shared";
import { sendJson } from "@/lib/client/api";
import type { ChallengeLoanTerms, LoanReplayResult } from "@/lib/contracts";
import { formatCompactInrFromPaise } from "@/lib/format";
import { resolveLocale } from "@/lib/i18n/config";
import { CHART_COLORS, MonthChart, type MonthLabel, MonthTable } from "./month-chart";
import { parseRate, parseTerm } from "./terms";
import { CARD, Money, Notice, Row } from "./ui";
import { useOwnerAction, useRefreshOnFocus } from "./use-owner-action";

const sameTerms = (a: ChallengeLoanTerms, b: ChallengeLoanTerms) =>
  a.annualRateBps === b.annualRateBps && a.termMonths === b.termMonths;

export function LoanPlanner({
  applicationId,
  applicationRevision,
  isDraft,
  savedTerms,
  initial,
  months,
  existingPaymentsPaise,
  existingLoanPaise,
  endDate,
}: {
  readonly applicationId: string;
  readonly applicationRevision: number;
  readonly isDraft: boolean;
  readonly savedTerms: ChallengeLoanTerms;
  readonly initial: LoanReplayResult;
  readonly months: readonly MonthLabel[];
  readonly existingPaymentsPaise: number;
  readonly existingLoanPaise: number;
  readonly endDate: string;
}) {
  const t = useTranslations("owner.loan");
  const tTerms = useTranslations("owner.application");
  const tFinance = useTranslations("finance");
  const tError = useTranslations("owner.errors");
  const locale = resolveLocale(useLocale());
  const { busy, error, run, refresh } = useOwnerAction<"calculate" | "use">();
  const [rate, setRate] = useState(String(initial.scenario.annualRateBps / 100));
  const [term, setTerm] = useState(String(initial.scenario.termMonths));
  const [checked, setChecked] = useState(false);
  const [result, setResult] = useState(initial);
  const [picked, setPicked] = useState<number | null>(null);
  const [used, setUsed] = useState(false);
  useRefreshOnFocus();

  const annualRateBps = parseRate(rate);
  const termMonths = parseTerm(term);
  const { scenario } = result;

  function calculate(terms: ChallengeLoanTerms) {
    setUsed(false);
    void run("calculate", async () => {
      setResult(
        await sendJson<LoanReplayResult>("POST", "/api/loan/replay", {
          caseId: result.caseId,
          scenario: terms,
        }),
      );
      setPicked(null);
    });
  }

  const rows = result.months.status === "present" ? result.months.value : [];
  const weakest = result.weakestMonth.status === "present" ? result.weakestMonth.value : null;
  const weakestIndex = rows.findIndex((row) => row.month === weakest?.month);
  const selected = picked ?? Math.max(0, weakestIndex);
  const shown = rows[selected];
  const last = rows.at(-1);
  const negative = rows.filter((row) => row.adjustedClosingCashPaise < 0).length;
  const series = [
    {
      name: t("recorded"),
      color: CHART_COLORS.first,
      values: rows.map((row) => row.recordedClosingCashPaise),
    },
    {
      name: t("adjusted"),
      color: CHART_COLORS.second,
      values: rows.map((row) => row.adjustedClosingCashPaise),
    },
  ];
  // Keeps a minus sign on the same line as its amount inside a sentence.
  const inline = (paise: number) => formatCompactInrFromPaise(paise, locale).replace("₹", "\u2060₹");

  return (
    <div className="space-y-6">
      <section aria-labelledby="try-heading" className={CARD}>
        <h2 id="try-heading" className="text-base font-semibold text-slate-900">
          {t("try")}
        </h2>
        <dl className="mt-1">
          <Row label={tTerms("amount")}>
            <Money paise={scenario.principalPaise} />
          </Row>
        </dl>
        <form
          noValidate
          className="mt-2 space-y-4"
          onSubmit={(event: FormEvent) => {
            event.preventDefault();
            setChecked(true);
            if (annualRateBps !== null && termMonths !== null) {
              calculate({ ...savedTerms, annualRateBps, termMonths });
            }
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <TextInput
              label={tTerms("rate")}
              inputMode="decimal"
              autoComplete="off"
              value={rate}
              onChange={(event) => setRate(event.target.value)}
              {...(checked && annualRateBps === null ? { error: tTerms("rateError") } : {})}
            />
            <TextInput
              label={tTerms("term")}
              inputMode="numeric"
              autoComplete="off"
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              {...(checked && termMonths === null ? { error: tTerms("termError") } : {})}
            />
          </div>
          {error ? <Notice tone="error">{tError(error)}</Notice> : null}
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button type="submit" disabled={busy !== null} isLoading={busy === "calculate"}>
              {t("calculate")}
            </Button>
            <Button
              variant="ghost"
              disabled={busy !== null}
              onClick={() => {
                setRate(String(savedTerms.annualRateBps / 100));
                setTerm(String(savedTerms.termMonths));
                setChecked(false);
                calculate(savedTerms);
              }}
            >
              {t("reset")}
            </Button>
          </div>
        </form>
      </section>

      <section aria-live="polite" className={CARD}>
        <p className="text-sm font-medium text-slate-600">{t("emi")}</p>
        <p className="mt-1 text-2xl font-semibold text-slate-950">
          <CurrencyAmount paise={result.monthlyEmiPaise} />
        </p>
        <p className="text-sm text-slate-600">
          {t("for", { rate: scenario.annualRateBps / 100, months: scenario.termMonths })}
        </p>
        {weakest ? (
          <div className="mt-3">
            <Notice tone={weakest.adjustedClosingCashPaise < 0 ? "warning" : "info"}>
              <p className="font-semibold">
                {t("tight", { month: months[weakestIndex]?.long ?? weakest.month })}
              </p>
              <p>
                {t(weakest.adjustedClosingCashPaise < 0 ? "below" : "above", {
                  recorded: inline(weakest.recordedClosingCashPaise),
                  adjusted: inline(weakest.adjustedClosingCashPaise),
                  count: weakestIndex + 1,
                })}
              </p>
              <p>{t("negative", { count: negative })}</p>
            </Notice>
          </div>
        ) : null}
        {isDraft ? (
          used && sameTerms(scenario, savedTerms) ? (
            <div className="mt-3">
              <Notice tone="success">{t("used")}</Notice>
            </div>
          ) : sameTerms(scenario, savedTerms) ? null : (
            <Button
              variant="outline"
              className="mt-3 w-full sm:w-auto"
              disabled={busy !== null}
              isLoading={busy === "use"}
              onClick={() =>
                run("use", async () => {
                  await sendJson("PATCH", "/api/application", {
                    applicationId,
                    expectedApplicationRevision: applicationRevision,
                    terms: scenario,
                  });
                  setUsed(true);
                  refresh();
                })
              }
            >
              {t("use")}
            </Button>
          )
        ) : (
          <p className="mt-3 text-sm leading-6 text-slate-600">{t("locked")}</p>
        )}
      </section>

      {shown && last ? (
        <section className={CARD}>
          <MonthChart
            label={t("chart")}
            mode="line"
            months={months}
            series={series}
            selected={selected}
            onSelect={setPicked}
          />
          <p className="mt-2 text-xs text-slate-600">{t("pick")}</p>
          <div role="status" className="mt-2 rounded-lg bg-slate-50 px-3 py-1">
            <p className="pt-2 text-sm font-semibold text-slate-900">{months[selected]?.long}</p>
            <dl className="divide-y divide-slate-200">
              <Row label={t("recorded")}>
                <CurrencyAmount paise={shown.recordedClosingCashPaise} />
              </Row>
              <Row label={t("newPayments")}>
                <CurrencyAmount paise={shown.cumulativeNewEmiPaise} />
              </Row>
              <Row label={t("adjusted")}>
                <CurrencyAmount paise={shown.adjustedClosingCashPaise} />
              </Row>
            </dl>
          </div>
          <MonthTable
            summary={t("table")}
            monthHeading={t("chart")}
            months={months}
            series={series}
          />
        </section>
      ) : null}

      <section className={CARD}>
        <dl className="divide-y divide-slate-100">
          {last ? (
            <Row label={t("end", { date: endDate })}>
              <Money paise={last.adjustedClosingCashPaise} />
            </Row>
          ) : null}
          <Row
            label={
              <>
                {t("existing")}
                <span className="block text-xs">{t("existingNote")}</span>
              </>
            }
          >
            <Money paise={existingPaymentsPaise} />
          </Row>
          <Row label={t("oldLoan")}>
            <Money paise={existingLoanPaise} />
          </Row>
          <Row label={t("coverage")}>
            {result.historicalCoverageRatioX100.status === "present"
              ? `₹${(result.historicalCoverageRatioX100.value / 100).toFixed(2)}`
              : t("unavailable")}
          </Row>
        </dl>
        <p className="mt-1 text-xs leading-5 text-slate-600">{t("coverageNote")}</p>
        <h2 className="mt-4 text-sm font-semibold text-slate-900">{t("assumptions")}</h2>
        <ul className="mt-1 list-disc space-y-1 pl-5 text-sm leading-6 text-slate-700">
          {result.assumptions.map((key) => (
            <li key={key}>{tFinance(key)}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
