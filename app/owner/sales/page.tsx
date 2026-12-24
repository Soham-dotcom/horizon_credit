import { getLocale, getTranslations } from "next-intl/server";
import { CopyText } from "@/components/owner/copy-text";
import { CaseProblem, OwnerPage } from "@/components/owner/owner-page";
import { SalesExplorer, type SalesMonth } from "@/components/owner/sales-explorer";
import { CARD, Money, Row } from "@/components/owner/ui";
import { isoDateToMonthKey } from "@/lib/contracts";
import { revenue, salesChange, salesDip } from "@/lib/finance";
import { formatCompactInrFromPaise, formatInrFromPaise } from "@/lib/format";
import { resolveLocale } from "@/lib/i18n/config";
import { billHref } from "@/lib/server/collections";
import { monthLabel } from "@/lib/server/month-labels";
import {
  loadOwnerApplication,
  loadOwnerCase,
  requireOwnerPage,
} from "@/lib/server/owner-page";

const size = (value: number | null) => Math.abs(value ?? 0).toFixed(2);
const signed = (value: number | null) =>
  value === null ? "" : `${value < 0 ? "−" : "+"}${size(value)}%`;

export default async function SalesPage() {
  const viewer = await requireOwnerPage();
  const [loaded, application] = await Promise.all([
    loadOwnerCase(),
    loadOwnerApplication(viewer),
  ]);
  const t = await getTranslations("owner.sales");
  const locale = resolveLocale(await getLocale());

  if (typeof loaded === "string") {
    return (
      <OwnerPage title={t("title")} subtitle={t("subtitle")}>
        <CaseProblem reason={loaded} />
      </OwnerPage>
    );
  }

  const { source, snapshot } = loaded;
  const { value: sales } = revenue(source);
  const months: SalesMonth[] = sales.months.map((row, index) => {
    const previous = sales.months[index - 1]?.month;
    return {
      label: monthLabel(row.month, locale),
      salesPaise: row.netSalesPaise,
      change:
        row.changePaise === null
          ? null
          : { paise: row.changePaise, percent: signed(row.changePercent) },
      movers: previous
        ? salesChange(source, previous, row.month, "buyer")
            .value.contributions.filter((c) => c.changePaise !== 0)
            .map((c) => ({ name: c.name, paise: c.changePaise }))
        : [],
      bills: snapshot.invoices
        .filter((bill) => isoDateToMonthKey(bill.issuedOn) === row.month)
        .map((bill) => ({
          id: bill.invoiceId,
          href: billHref(bill.invoiceId, "priority"),
          customer: bill.customerName,
          paise: bill.netSalesPaise,
        })),
    };
  });

  const dip = salesDip(source, "buyer");
  const june = dip.june.value;
  const july = dip.julyVsMay.value;
  const mainFall = june.contributions.reduce((low, c) =>
    c.changePaise < low.changePaise ? c : low,
  );
  const short = (paise: number) => formatCompactInrFromPaise(paise, locale);
  // The bank gets exact figures. The owner reads lakh, with exact months below.
  const money = {
    may: formatInrFromPaise(june.fromPaise),
    june: formatInrFromPaise(june.toPaise),
    july: formatInrFromPaise(july.toPaise),
    august: formatInrFromPaise(dip.august.value.toPaise),
  };
  const granted = application?.grantedCategories ?? [];
  const named = granted.includes("customer_detail");

  return (
    <OwnerPage title={t("title")} subtitle={t("subtitle")}>
      <section className={CARD}>
        <dl className="divide-y divide-slate-100">
          <Row label={t("total")}>
            <Money paise={sales.annualNetSalesPaise} />
          </Row>
          <Row label={t("average")}>
            <Money paise={sales.averageMonthlyPaise} />
          </Row>
        </dl>
      </section>

      <section aria-labelledby="why-heading" className={CARD}>
        <h2 id="why-heading" className="text-base font-semibold text-slate-900">
          {t("why")}
        </h2>
        <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-6 text-slate-700">
          <li>
            {t("june", {
              june: short(june.toPaise),
              may: short(june.fromPaise),
              fall: short(Math.abs(june.changePaise)),
              percent: size(june.changePercent),
            })}
          </li>
          <li>{t("july", { july: short(july.toPaise), percent: size(july.changePercent) })}</li>
          <li>{t("august", { august: short(dip.august.value.toPaise) })}</li>
          <li>
            {t("buyer", {
              buyer: mainFall.name,
              amount: short(Math.abs(mainFall.changePaise)),
              percent: size(mainFall.contributionPercent),
            })}
          </li>
        </ul>
        <p className="mt-3 text-sm leading-6 text-slate-700">{t("unknown")}</p>
      </section>

      <SalesExplorer
        months={months}
        initial={Math.max(0, months.findIndex((m) => m.label.key === june.to))}
      />

      <section className={CARD}>
        <CopyText
          key={`${locale}-${named}`}
          label={t("bank")}
          hint={[
            t(named ? "bankNamed" : "bankHidden"),
            granted.includes("monthly_sales") ? "" : t("bankNotShared"),
          ]
            .filter(Boolean)
            .join(" ")}
          message={t("bankText", {
            ...money,
            junePercent: size(june.changePercent),
            julyPercent: size(july.changePercent),
            buyer: named
              ? t("bankBuyer", {
                  buyer: mainFall.name,
                  percent: size(mainFall.contributionPercent),
                })
              : "",
          })}
        />
      </section>
    </OwnerPage>
  );
}
