import { getLocale, getTranslations } from "next-intl/server";
import type { ProjectedApplicationView } from "@/lib/contracts";
import { formatTimestamp } from "@/lib/format";
import { resolveLocale } from "@/lib/i18n/config";
import { sharingHistory } from "@/lib/sharing-history";
import { CARD } from "./ui";

/** Every time the owner shared or withdrew something, newest first. */
export async function SharingHistory({
  application,
}: {
  readonly application: ProjectedApplicationView;
}) {
  const t = await getTranslations("owner");
  const locale = resolveLocale(await getLocale());
  const changes = sharingHistory(application.timeline).toReversed();
  return (
    <section aria-labelledby="history-heading" className={CARD}>
      <h2 id="history-heading" className="text-base font-semibold text-slate-900">
        {t("share.history")}
      </h2>
      {changes.length === 0 ? (
        <p className="mt-1 text-sm leading-6 text-slate-700">{t("share.historyNone")}</p>
      ) : (
        <ol className="mt-2 divide-y divide-slate-100">
          {changes.map((change) => {
            const request = application.resolvedRequests.find((r) => r.requestId === change.requestId);
            return (
              <li key={change.eventId} className="py-3 text-sm leading-6 text-slate-700">
                <time dateTime={change.occurredAt} className="text-xs text-slate-600">
                  {formatTimestamp(change.occurredAt, locale)} · {t("share.historyVersion", { number: change.scopeRevision })}
                </time>
                {(["shared", "withdrawn"] as const).map((kind) =>
                  change[kind].length > 0 ? (
                    <p key={kind}>
                      <span className="font-medium text-slate-950">{t(`share.history_${kind}`)}:</span>{" "}
                      {change[kind].map((c) => t(`categories.${c}.name`)).join(", ")}
                    </p>
                  ) : null,
                )}
                {request ? (
                  <p className="break-words">
                    {t("share.historyAsked")}: “{request.reason}”
                  </p>
                ) : null}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
