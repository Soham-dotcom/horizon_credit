"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button, TextareaField } from "@/components/shared";
import { sendJson } from "@/lib/client/api";
import type {
  AuthorizedCaseView,
  DisclosureCategory,
  InformationRequest,
  SharingMutationResult,
} from "@/lib/contracts";
import { LenderPreview } from "./lender-preview";
import { CARD, Notice } from "./ui";
import { useOwnerAction, useRefreshOnFocus } from "./use-owner-action";

interface RequestListProps {
  readonly applicationId: string;
  readonly applicationRevision: number;
  readonly scopeRevision: number;
  readonly granted: readonly DisclosureCategory[];
  readonly requests: readonly InformationRequest[];
}

export function RequestList(props: RequestListProps) {
  const t = useTranslations("owner.application");
  const [answered, setAnswered] = useState<"allowed" | "refused" | null>(null);
  useRefreshOnFocus();

  return (
    <>
      {answered ? <Notice tone="success">{t(answered)}</Notice> : null}
      {props.requests.length > 0 ? (
        <section aria-labelledby="requests-heading" className="space-y-3">
          <h2 id="requests-heading" className="text-base font-semibold text-slate-900">
            {t("requests")}
          </h2>
          {props.requests.map((request) => (
            <RequestCard
              key={request.requestId}
              {...props}
              request={request}
              onAnswered={setAnswered}
            />
          ))}
        </section>
      ) : null}
    </>
  );
}

function RequestCard({
  applicationId,
  applicationRevision,
  scopeRevision,
  granted,
  request,
  onAnswered,
}: RequestListProps & {
  readonly request: InformationRequest;
  readonly onAnswered: (result: "allowed" | "refused") => void;
}) {
  const t = useTranslations("owner.application");
  const tShare = useTranslations("owner.share");
  const tCategory = useTranslations("owner.categories");
  const tError = useTranslations("owner.errors");
  const router = useRouter();
  const { busy, error, run } = useOwnerAction<"see" | "approve" | "decline">();
  const [note, setNote] = useState("");
  const [preview, setPreview] = useState<AuthorizedCaseView | null>(null);

  const category = request.category;
  const needsCustomer =
    category === "invoice_evidence" && !granted.includes("customer_detail");

  function answer(decision: "approve" | "decline") {
    void run(decision, async () => {
      await sendJson("PATCH", `/api/requests/${encodeURIComponent(request.requestId)}`, {
        applicationId,
        decision,
        expectedApplicationRevision: applicationRevision,
        expectedScopeRevision: scopeRevision,
        // The card and button both say that customer details are included.
        alsoGrantRequiredDependencies: decision === "approve" && needsCustomer,
        ...(note.trim() ? { responseNote: note.trim() } : {}),
        idempotencyKey: `${decision}-${request.requestId}`,
      });
      onAnswered(decision === "approve" ? "allowed" : "refused");
      router.refresh();
    });
  }

  return (
    <article className={`${CARD} space-y-3 border-amber-300`}>
      <h3 className="text-sm font-semibold text-slate-900">
        {category ? tCategory(`${category}.name`) : t("external")}
      </h3>
      {category ? (
        <div className="space-y-0.5 text-sm leading-6 text-slate-700">
          <p>
            <span className="font-medium">{tShare("shows")}</span>{" "}
            {tCategory(`${category}.shows`)}
          </p>
          <p>
            <span className="font-medium">{tShare("hides")}</span>{" "}
            {tCategory(`${category}.hides`)}
          </p>
        </div>
      ) : (
        <div className="space-y-1 text-sm leading-6 text-slate-700">
          <p className="font-medium text-slate-900">{request.externalTopic}</p>
          <p>{t("externalNote")}</p>
        </div>
      )}
      <p className="text-sm leading-6 text-slate-700">
        <span className="font-medium">{t("reason")}:</span> {request.reason}
      </p>
      {needsCustomer ? <Notice tone="warning">{t("alsoNeeds")}</Notice> : null}
      {category ? (
        preview ? (
          <LenderPreview view={preview} />
        ) : (
          <Button
            variant="outline"
            disabled={busy !== null}
            isLoading={busy === "see"}
            onClick={() =>
              run("see", async () => {
                const result = await sendJson<SharingMutationResult>("POST", "/api/sharing", {
                  applicationId,
                  mode: "preview",
                  categories: [
                    ...granted,
                    ...(needsCustomer ? ["customer_detail"] : []),
                    category,
                  ],
                  expectedScopeRevision: scopeRevision,
                });
                setPreview(result.previewCase);
              })
            }
          >
            {t("see")}
          </Button>
        )
      ) : null}
      <TextareaField
        label={t("note")}
        rows={2}
        maxLength={1000}
        value={note}
        onChange={(event) => setNote(event.target.value)}
      />
      {error ? <Notice tone="error">{tError(error)}</Notice> : null}
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button
          disabled={busy !== null}
          isLoading={busy === "approve"}
          onClick={() => answer("approve")}
        >
          {t(category ? (needsCustomer ? "allowBoth" : "allow") : "agree")}
        </Button>
        <Button
          variant="outline"
          disabled={busy !== null}
          isLoading={busy === "decline"}
          onClick={() => answer("decline")}
        >
          {t(category ? "decline" : "declineExternal")}
        </Button>
      </div>
      <p className="text-xs leading-5 text-slate-600">{t("declineNote")}</p>
    </article>
  );
}
