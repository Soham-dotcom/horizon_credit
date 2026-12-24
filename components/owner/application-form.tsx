"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { type FormEvent, useState } from "react";
import {
  APP_ROUTES,
  Button,
  CurrencyAmount,
  TextInput,
} from "@/components/shared";
import { sendJson } from "@/lib/client/api";
import type {
  ChallengeLoanTerms,
  DisclosureCategory,
  ProjectedApplicationView,
} from "@/lib/contracts";
import { CARD, LINK, Notice, Row } from "./ui";
import { useOwnerAction, useRefreshOnFocus } from "./use-owner-action";

function parseRate(text: string): number | null {
  const value = text.trim();
  if (!/^\d{1,2}(\.\d{1,2})?$/.test(value)) {
    return null;
  }
  const bps = Math.round(Number(value) * 100);
  return bps <= 4000 ? bps : null;
}

function parseTerm(text: string): number | null {
  const value = text.trim();
  const months = /^\d{1,3}$/.test(value) ? Number(value) : 0;
  return months >= 12 && months <= 120 ? months : null;
}

export function ApplicationForm({
  applicationId,
  applicationRevision,
  scopeRevision,
  terms,
  emiPaise,
  granted,
}: {
  readonly applicationId: string;
  readonly applicationRevision: number;
  readonly scopeRevision: number;
  readonly terms: ChallengeLoanTerms;
  readonly emiPaise: number;
  readonly granted: readonly DisclosureCategory[];
}) {
  const t = useTranslations("owner.application");
  const tCategory = useTranslations("owner.categories");
  const tError = useTranslations("owner.errors");
  const router = useRouter();
  const { busy, error, run } = useOwnerAction<"save" | "review" | "submit">();
  const [rate, setRate] = useState(String(terms.annualRateBps / 100));
  const [months, setMonths] = useState(String(terms.termMonths));
  const [checked, setChecked] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [saved, setSaved] = useState(false);
  useRefreshOnFocus();

  const annualRateBps = parseRate(rate);
  const termMonths = parseTerm(months);
  const matchesSaved =
    annualRateBps === terms.annualRateBps && termMonths === terms.termMonths;

  /** Saves first, so the review step always shows the terms that will be sent. */
  function save(next: "save" | "review") {
    setChecked(true);
    setSaved(false);
    if (annualRateBps === null || termMonths === null) {
      return;
    }
    void run(next, async () => {
      if (!matchesSaved) {
        await sendJson<ProjectedApplicationView>("PATCH", "/api/application", {
          applicationId,
          expectedApplicationRevision: applicationRevision,
          terms: { ...terms, annualRateBps, termMonths },
        });
        router.refresh();
      }
      if (next === "review") {
        setReviewing(true);
      } else {
        setSaved(true);
      }
    });
  }

  const edit = (set: (value: string) => void) => (value: string) => {
    set(value);
    setSaved(false);
    setReviewing(false);
  };

  if (reviewing && matchesSaved) {
    return (
      <section aria-labelledby="review-heading" className={CARD}>
        <h2 id="review-heading" className="text-base font-semibold text-slate-900">
          {t("reviewHeading")}
        </h2>
        <dl className="mt-2 divide-y divide-slate-100">
          <Row label={t("purpose")}>{t("purposeValue")}</Row>
          <Row label={t("amount")}>
            <CurrencyAmount paise={terms.principalPaise} />
          </Row>
          <Row label={t("rate")}>{t("rateValue", { rate: terms.annualRateBps / 100 })}</Row>
          <Row label={t("term")}>{t("termValue", { months: terms.termMonths })}</Row>
          <Row label={t("emi")}>
            <CurrencyAmount paise={emiPaise} />
          </Row>
        </dl>
        <h3 className="mt-4 text-sm font-semibold text-slate-900">{t("sharing")}</h3>
        {granted.length === 0 ? (
          <p className="text-sm leading-6 text-slate-700">{t("sharingNone")}</p>
        ) : (
          <ul className="list-disc pl-5 text-sm leading-6 text-slate-700">
            {granted.map((category) => (
              <li key={category}>{tCategory(`${category}.name`)}</li>
            ))}
          </ul>
        )}
        <Link href={APP_ROUTES.owner.share} className={LINK}>
          {t("changeSharing")}
        </Link>
        <div className="mt-3 space-y-3">
          <Notice tone="info">{t("reviewNote")}</Notice>
          {error ? <Notice tone="error">{tError(error)}</Notice> : null}
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              disabled={busy !== null}
              isLoading={busy === "submit"}
              onClick={() =>
                run("submit", async () => {
                  await sendJson("POST", "/api/application", {
                    applicationId,
                    terms,
                    expectedApplicationRevision: applicationRevision,
                    expectedScopeRevision: scopeRevision,
                    idempotencyKey: `submit-${applicationId}`,
                  });
                  router.refresh();
                })
              }
            >
              {t("submit")}
            </Button>
            <Button
              variant="ghost"
              disabled={busy !== null}
              onClick={() => setReviewing(false)}
            >
              {t("back")}
            </Button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section aria-labelledby="terms-heading" className={CARD}>
      <h2 id="terms-heading" className="text-base font-semibold text-slate-900">
        {t("termsHeading")}
      </h2>
      <dl className="mt-2 divide-y divide-slate-100">
        <Row label={t("purpose")}>{t("purposeValue")}</Row>
        <Row label={t("amount")}>
          <CurrencyAmount paise={terms.principalPaise} />
        </Row>
      </dl>
      <form
        noValidate
        className="mt-3 space-y-4"
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          save("review");
        }}
      >
        <TextInput
          label={t("rate")}
          inputMode="decimal"
          autoComplete="off"
          value={rate}
          onChange={(event) => edit(setRate)(event.target.value)}
          {...(checked && annualRateBps === null ? { error: t("rateError") } : {})}
        />
        <TextInput
          label={t("term")}
          inputMode="numeric"
          autoComplete="off"
          value={months}
          onChange={(event) => edit(setMonths)(event.target.value)}
          {...(checked && termMonths === null ? { error: t("termError") } : {})}
        />
        {matchesSaved ? (
          <dl>
            <Row label={t("emi")}>
              <CurrencyAmount paise={emiPaise} />
            </Row>
          </dl>
        ) : null}
        <p className="text-sm leading-6 text-slate-600">{t("termsNote")}</p>
        {error ? <Notice tone="error">{tError(error)}</Notice> : null}
        {saved ? <Notice tone="success">{t("savedDraft")}</Notice> : null}
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button type="submit" disabled={busy !== null} isLoading={busy === "review"}>
            {t("review")}
          </Button>
          <Button
            variant="outline"
            disabled={busy !== null}
            isLoading={busy === "save"}
            onClick={() => save("save")}
          >
            {t("save")}
          </Button>
        </div>
      </form>
    </section>
  );
}
