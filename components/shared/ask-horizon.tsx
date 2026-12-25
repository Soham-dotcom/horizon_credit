"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { ApiRequestError, sendJson } from "@/lib/client/api";
import type {
  AskHorizonResult,
  AskScreenContext,
  EvidenceRef,
} from "@/lib/contracts";
import { resolveLocale } from "@/lib/i18n/config";
import { Button } from "./button";
import { Icon } from "./icon";

const OPEN_EVENT = "horizon:ask";
const OWNER_SCREENS = ["collections", "sales", "loan", "application", "share"] as const;
const QUESTIONS = ["q1", "q2", "q3", "q4"] as const;
const DERIVED = [
  "monthly-sales-summary",
  "buyer-concentration-summary",
  "unpaid-bills-summary",
  "customer-detail-summary",
  "debt-and-cash-summary",
  "loan-replay-summary",
] as const;

function useScreen(): AskScreenContext {
  const pathname = usePathname() ?? "";
  if (pathname.startsWith("/review")) {
    return "review";
  }
  return OWNER_SCREENS.find((s) => pathname.startsWith(`/owner/${s}`)) ?? "home";
}

function Suggestions({ onPick }: { readonly onPick: (question: string) => void }) {
  const t = useTranslations("common.ask");
  const screen = useScreen();
  return (
    <ul className="space-y-2">
      {QUESTIONS.filter((q) => screen === "review" || q === "q1" || q === "q2").map((q) => {
        const question = t(`suggest.${screen}.${q}` as "suggest.home.q1");
        return (
          <li key={q}>
            <button
              type="button"
              onClick={() => onPick(question)}
              className="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg border border-brand-200 bg-white px-3 py-2 text-left text-sm font-medium text-brand-800 hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
            >
              {question}
              <Icon name="arrow" className="h-4 w-4" />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** A card with two questions that fit the current screen. Opens the panel. */
export function AskPrompt() {
  const t = useTranslations("common.ask");
  return (
    <section
      aria-labelledby="ask-prompt-heading"
      className="rounded-2xl border border-brand-200 bg-brand-50 p-5"
    >
      <h2 id="ask-prompt-heading" className="flex items-center gap-2 text-base font-semibold text-slate-950">
        <Icon name="ask" className="h-5 w-5 text-brand-700" />
        {t("title")}
      </h2>
      <p className="mt-1 mb-3 text-sm leading-6 text-slate-700">{t("homeText")}</p>
      <Suggestions
        onPick={(question) =>
          window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: question }))
        }
      />
    </section>
  );
}

interface Exchange {
  readonly id: number;
  readonly question: string;
  readonly result: AskHorizonResult;
}

function sourceKey(ref: EvidenceRef) {
  return DERIVED.find((id) => id === ref.sourceId);
}

function Answer({
  result,
  onNavigate,
}: {
  readonly result: AskHorizonResult;
  readonly onNavigate: () => void;
}) {
  const t = useTranslations("common.ask");
  const [lead, ...rest] = result.figures;
  const blocked = result.status === "access_blocked";
  return (
    <div className="space-y-3">
      <p lang={result.language} className={`leading-7 ${blocked ? "flex gap-2 text-slate-900" : "text-slate-950"}`}>
        {blocked ? <Icon name="share" className="mt-1 h-5 w-5 text-amber-800" /> : null}
        <span>{result.answer}</span>
      </p>
      {lead ? (
        <p lang={result.language} className="rounded-lg bg-brand-50 px-3 py-2 text-sm text-slate-700">
          {lead.label}
          <span className="block text-lg font-semibold text-slate-950 tabular-nums">{lead.value}</span>
        </p>
      ) : null}
      {result.limitation ? (
        <p lang={result.language} className="border-l-2 border-gold pl-3 text-sm leading-6 text-slate-700">
          {result.limitation}
        </p>
      ) : null}
      {result.howCalculated ? (
        <details className="text-sm leading-6 text-slate-700">
          <summary className="flex min-h-11 cursor-pointer items-center font-medium text-brand-700 underline underline-offset-4">
            {t("how")}
          </summary>
          <p lang={result.language}>{result.howCalculated}</p>
          {rest.length > 0 ? (
            <dl lang={result.language} className="mt-2 divide-y divide-slate-100">
              {rest.map((figure) => (
                <div key={figure.label} className="flex flex-wrap justify-between gap-x-3 py-1.5">
                  <dt>{figure.label}</dt>
                  <dd className="ml-auto font-medium text-slate-950 tabular-nums">{figure.value}</dd>
                </div>
              ))}
            </dl>
          ) : null}
          {result.evidence.length > 0 ? (
            <>
              <p className="mt-2 font-medium text-slate-900">{t("sources")}</p>
              <ul className="list-disc pl-5">
                {result.evidence.map((ref) => {
                  const key = sourceKey(ref);
                  return (
                    <li key={`${ref.sourceType}:${ref.sourceId}`}>
                      {key ? t(`derived.${key}`) : <span translate="no">{ref.sourceId}</span>}
                    </li>
                  );
                })}
              </ul>
            </>
          ) : null}
        </details>
      ) : null}
      {result.nextAction ? (
        result.nextHref ? (
          <Link
            href={result.nextHref}
            lang={result.language}
            onClick={onNavigate}
            className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-brand-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-brand-600"
          >
            {result.nextAction}
            <Icon name="arrow" className="h-4 w-4" />
          </Link>
        ) : (
          <p lang={result.language} className="text-sm font-medium text-slate-800">{result.nextAction}</p>
        )
      ) : null}
      <p className="text-xs text-slate-600">{t(result.isFallback ? "fallback" : "ai")}</p>
    </div>
  );
}

/**
 * The question panel for both roles. Pass the lender's scope revision as
 * `scopeRevision` and also as `key`, so old answers vanish when sharing changes.
 */
export function AskHorizon({
  caseId,
  scopeRevision,
  onScopeChanged,
}: {
  readonly caseId: string;
  readonly scopeRevision?: number;
  readonly onScopeChanged?: () => void;
}) {
  const t = useTranslations("common.ask");
  const locale = resolveLocale(useLocale());
  const screen = useScreen();
  const headingId = useId();
  const inputId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const newest = useRef<HTMLElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const conversation = useRef<string | null>(null);
  const [question, setQuestion] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const [failed, setFailed] = useState<"error" | "changed" | null>(null);
  const [exchanges, setExchanges] = useState<readonly Exchange[]>([]);

  async function ask(text: string) {
    const trimmed = text.trim();
    if (!trimmed || pending !== null) {
      return;
    }
    setPending(trimmed);
    setFailed(null);
    setQuestion("");
    conversation.current ??= crypto.randomUUID();
    try {
      const result = await sendJson<AskHorizonResult>("POST", "/api/ask", {
        caseId,
        question: trimmed,
        locale,
        screenContext: screen,
        conversationId: conversation.current,
        ...(scopeRevision === undefined ? {} : { expectedScopeRevision: scopeRevision }),
      });
      setExchanges((all) => [...all, { id: all.length, question: trimmed, result }]);
    } catch (error) {
      if (error instanceof ApiRequestError && error.code === "STALE_REVISION") {
        setExchanges([]);
        conversation.current = null;
        onScopeChanged?.();
      }
      setQuestion(trimmed);
      setFailed(
        error instanceof ApiRequestError && error.code === "STALE_REVISION" ? "changed" : "error",
      );
    } finally {
      setPending(null);
    }
  }

  const askLatest = useRef(ask);
  useEffect(() => {
    askLatest.current = ask;
  });
  useEffect(() => {
    const open = (event: Event) => {
      dialog.current?.showModal();
      void askLatest.current((event as CustomEvent<string>).detail);
    };
    window.addEventListener(OPEN_EVENT, open);
    return () => window.removeEventListener(OPEN_EVENT, open);
  }, []);
  useEffect(() => {
    const box = list.current;
    if (!box) {
      return;
    }
    // Moves only the list. scrollIntoView would also push the header away.
    if (pending !== null || failed) {
      box.scrollTop = box.scrollHeight;
    } else if (newest.current) {
      // Start at the question, so a long answer is read from its first line.
      box.scrollTop +=
        newest.current.getBoundingClientRect().top - box.getBoundingClientRect().top - 16;
    }
  }, [exchanges, pending, failed]);

  return (
    <>
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        className="fixed right-4 bottom-20 z-40 inline-flex min-h-12 items-center gap-2 rounded-full bg-brand-700 px-5 text-sm font-semibold text-white shadow-lg hover:bg-brand-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 lg:right-8 lg:bottom-6"
      >
        <Icon name="ask" />
        {t("open")}
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={headingId}
        onClick={(event) => {
          // Only the backdrop itself, not anything inside the panel.
          if (event.target === event.currentTarget) {
            event.currentTarget.close();
          }
        }}
        className="mt-auto mr-0 mb-0 ml-auto h-[92dvh] max-h-none w-full max-w-none overflow-hidden rounded-t-2xl bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-navy/50 sm:h-dvh sm:w-[26rem] sm:rounded-none"
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between gap-3 bg-navy px-4 py-2.5 text-white">
            <h2 id={headingId} className="flex items-center gap-2 text-base font-semibold">
              <Icon name="ask" className="h-5 w-5 text-gold" />
              {t("title")}
            </h2>
            <button
              type="button"
              aria-label={t("close")}
              onClick={() => dialog.current?.close()}
              className="grid h-11 w-11 place-items-center rounded-lg hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-white"
            >
              <Icon name="close" />
            </button>
          </div>

          <div ref={list} className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-4">
            <p className="text-sm leading-6 text-slate-600">{t("intro")}</p>
            <div aria-live="polite" className="space-y-5">
              {exchanges.map((exchange, index) => (
                <article
                  key={exchange.id}
                  ref={index === exchanges.length - 1 ? newest : undefined}
                  className="space-y-2"
                >
                  <p className="ml-auto w-fit max-w-[88%] rounded-2xl rounded-br-sm bg-slate-100 px-3.5 py-2 text-sm leading-6">
                    <span className="sr-only">{t("you")}: </span>
                    {exchange.question}
                  </p>
                  <div className="rounded-2xl border border-slate-200 p-4 shadow-xs">
                    <Answer result={exchange.result} onNavigate={() => dialog.current?.close()} />
                  </div>
                </article>
              ))}
              {pending !== null ? (
                <div className="space-y-2">
                  <p className="ml-auto w-fit max-w-[88%] rounded-2xl rounded-br-sm bg-slate-100 px-3.5 py-2 text-sm leading-6">
                    {pending}
                  </p>
                  <p className="flex items-center gap-2 text-sm text-slate-600">
                    <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-brand-600 border-t-transparent" />
                    {t("thinking")}
                  </p>
                </div>
              ) : null}
            </div>
            {failed ? (
              <p role="alert" className="rounded-lg border border-rose-300 bg-rose-50 p-3 text-sm leading-6 text-rose-950">
                {t(failed)}
              </p>
            ) : null}
            {pending === null ? (
              <div>
                <p className="mb-2 text-sm font-medium text-slate-700">{t("try")}</p>
                <Suggestions onPick={(text) => void ask(text)} />
              </div>
            ) : null}
          </div>

          <form
            className="flex items-end gap-2 border-t border-slate-200 bg-white p-3"
            onSubmit={(event: FormEvent) => {
              event.preventDefault();
              void ask(question);
            }}
          >
            <label htmlFor={inputId} className="sr-only">
              {t("placeholder")}
            </label>
            <textarea
              id={inputId}
              rows={2}
              maxLength={1000}
              value={question}
              placeholder={t("placeholder")}
              onChange={(event) => setQuestion(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  void ask(question);
                }
              }}
              className="min-h-11 flex-1 resize-none rounded-lg border border-slate-300 px-3 py-2 text-base leading-6 focus-visible:outline-2 focus-visible:outline-brand-600"
            />
            <Button type="submit" disabled={pending !== null || question.trim() === ""}>
              {t("send")}
            </Button>
          </form>
        </div>
      </dialog>
    </>
  );
}
