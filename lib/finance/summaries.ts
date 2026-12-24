// Field minimisation only. Soham's server must still check role, category and revision
// BEFORE calling a function. These projections never return raw source IDs.
import { collections, concentration, receivables } from './collections'
import { cashFlow, obligations } from './cash'
import { replayLoan } from './loan'
import { revenue, salesChange } from './revenue'
import type { Snapshot } from './source'

function summary<T extends { evidence: string[]; sourceSha256: string }>(metric: T) {
  const result: Omit<T, "evidence" | "sourceSha256"> & { evidence?: string[]; sourceSha256?: string } = { ...metric }
  delete result.evidence
  delete result.sourceSha256
  return result
}

export const monthlySalesSummary = (c: Snapshot) => summary(revenue(c))
export const salesChangeSummary = (c: Snapshot, from: string, to: string) =>
  summary(salesChange(c, from, to, 'summary'))
export const concentrationSummary = (c: Snapshot) => summary(concentration(c))

export function unpaidSummary(c: Snapshot) {
  const { value, ...meta } = summary(receivables(c))
  const { count, bands, openPaise, ledgerPaise, unappliedPaise, openingPaise } = value
  return { ...meta, value: { count, bands, openPaise, ledgerPaise, unappliedPaise, openingPaise } }
}

export function customerDetails(c: Snapshot) {
  const { value, ...meta } = summary(collections(c))
  const buyers = value.rows.map(r => ({
    name: r.name, netSalesPaise: r.netSalesPaise, outstandingPaise: r.outstandingPaise,
    medianPaidDays: r.medianPaidDays, oldestDays: r.oldestDays, over60Paise: r.over60Paise,
    over90Paise: r.over90Paise, paidCount: r.paidCount, overdueDays: r.overdueDays
  }))
  return { ...meta, value: buyers }
}

export function repaymentSummary(c: Snapshot, annualRateBps: number, termMonths: number) {
  const {value, ...meta} = summary(cashFlow(c))
  const {openingPaise, closingPaise, netPaise, monthly, lowest, negativeDays} = value
  return { obligations: summary(obligations(c)), cash: {...meta,
    value:{openingPaise, closingPaise, netPaise, monthly, lowest, negativeDays}},
    replay: summary(replayLoan(c, annualRateBps, termMonths)) }
}
