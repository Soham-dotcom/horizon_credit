"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/shared";
import { sendJson } from "@/lib/client/api";
import {
  DISCLOSURE_CATEGORIES,
  type DisclosureCategory,
  type SharingMutationResult,
} from "@/lib/contracts";
import { LenderPreview } from "./lender-preview";
import { CARD, Notice } from "./ui";
import { useOwnerAction, useRefreshOnFocus } from "./use-owner-action";

export function ShareForm({
  applicationId,
  scopeRevision,
  granted,
}: {
  readonly applicationId: string;
  readonly scopeRevision: number;
  readonly granted: readonly DisclosureCategory[];
}) {
  const t = useTranslations("owner.share");
  const tPreview = useTranslations("owner.preview");
  const tCategory = useTranslations("owner.categories");
  const tError = useTranslations("owner.errors");
  const router = useRouter();
  const { busy, error, run } = useOwnerAction<"preview" | "confirm">();
  // Null means no edits: the boxes follow what is really shared.
  const [edits, setEdits] = useState<readonly DisclosureCategory[] | null>(null);
  const [preview, setPreview] = useState<SharingMutationResult | null>(null);
  const [saved, setSaved] = useState(false);
  useRefreshOnFocus();

  const selected = edits ?? granted;
  const changed =
    selected.length !== granted.length ||
    selected.some((category) => !granted.includes(category));
  const removing = granted.filter((category) => !selected.includes(category));
  // A preview is only good for the exact permissions it was made from.
  const current = preview?.scopeRevision === scopeRevision ? preview : null;

  function toggle(category: DisclosureCategory) {
    const next = selected.includes(category)
      ? selected.filter(
          (c) =>
            c !== category &&
            !(category === "customer_detail" && c === "invoice_evidence"),
        )
      : [...selected, category];
    setEdits(DISCLOSURE_CATEGORIES.filter((c) => next.includes(c)));
    setPreview(null);
    setSaved(false);
  }

  const send = (mode: "preview" | "confirm") =>
    sendJson<SharingMutationResult>("POST", "/api/sharing", {
      applicationId,
      mode,
      categories: selected,
      expectedScopeRevision: scopeRevision,
      // The same choice from the same state is the same action if retried.
      idempotencyKey: `share-${scopeRevision}-${selected.join("-")}`,
    });

  return (
    <div className="space-y-6">
      <section aria-labelledby="choose-heading" className={CARD}>
        <h2 id="choose-heading" className="text-base font-semibold text-slate-900">
          {t("choose")}
        </h2>
        <ul className="mt-2 divide-y divide-slate-200">
          {DISCLOSURE_CATEGORIES.map((category) => {
            const checked = selected.includes(category);
            const was = granted.includes(category);
            const blocked =
              category === "invoice_evidence" &&
              !selected.includes("customer_detail");
            const tag = checked
              ? was
                ? "tagShared"
                : "tagAdd"
              : was
                ? "tagRemove"
                : null;
            return (
              <li key={category} className="py-3">
                <label className={`flex gap-3 ${blocked ? "" : "cursor-pointer"}`}>
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={blocked || busy !== null}
                    onChange={() => toggle(category)}
                    aria-describedby={`${category}-detail`}
                    className="mt-1 h-5 w-5 shrink-0 accent-slate-900"
                  />
                  <span className="flex flex-1 flex-wrap items-start justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900">
                      {tCategory(`${category}.name`)}
                    </span>
                    {tag ? (
                      <span
                        className={`rounded-md border px-2 py-0.5 text-xs font-medium ${
                          tag === "tagShared"
                            ? "border-slate-300 bg-slate-100 text-slate-800"
                            : tag === "tagAdd"
                              ? "border-emerald-300 bg-emerald-50 text-emerald-950"
                              : "border-rose-300 bg-rose-50 text-rose-950"
                        }`}
                      >
                        {t(tag)}
                      </span>
                    ) : null}
                  </span>
                </label>
                <div id={`${category}-detail`} className="mt-1 space-y-0.5 pl-8 text-sm leading-6 text-slate-700">
                  <p>
                    <span className="font-medium">{t("shows")}</span>{" "}
                    {tCategory(`${category}.shows`)}
                  </p>
                  <p>
                    <span className="font-medium">{t("hides")}</span>{" "}
                    {tCategory(`${category}.hides`)}
                  </p>
                  {blocked ? (
                    <p className="font-medium text-amber-900">
                      {t(was ? "cascade" : "needsCustomer")}
                    </p>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
        <div className="mt-3 space-y-3">
          {removing.length > 0 ? (
            <Notice tone="warning">{t("withdrawNote")}</Notice>
          ) : null}
          {error ? <Notice tone="error">{tError(error)}</Notice> : null}
          {saved && !changed ? <Notice tone="success">{t("saved")}</Notice> : null}
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              variant={changed ? "primary" : "outline"}
              disabled={busy !== null}
              isLoading={busy === "preview"}
              onClick={() => run("preview", async () => setPreview(await send("preview")))}
            >
              {t("previewAction")}
            </Button>
            {changed ? (
              <Button
                variant="ghost"
                disabled={busy !== null}
                onClick={() => {
                  setEdits(null);
                  setPreview(null);
                }}
              >
                {t("discard")}
              </Button>
            ) : null}
          </div>
        </div>
      </section>

      {current ? (
        <section aria-labelledby="preview-heading" className={CARD}>
          <h2 id="preview-heading" className="mb-2 text-base font-semibold text-slate-900">
            {tPreview("heading")}
          </h2>
          <LenderPreview view={current.previewCase} />
          <div className="mt-4">
            {changed ? (
              <Button
                className="w-full sm:w-auto"
                disabled={busy !== null}
                isLoading={busy === "confirm"}
                onClick={() =>
                  run("confirm", async () => {
                    await send("confirm");
                    setPreview(null);
                    setSaved(true);
                    router.refresh();
                  })
                }
              >
                {t("confirm")}
              </Button>
            ) : (
              <p className="text-sm text-slate-600">{t("noChange")}</p>
            )}
          </div>
        </section>
      ) : null}
    </div>
  );
}
