// Private importer shape, not a public API. Narrow to Soham's validated contract at integration.
export type Payment = {
  receiptId: string; paidOn: string; paidPaise: number; buyer: string; billRef: string | null
}
export type Invoice = {
  invoiceId: string; issuedOn: string; buyer: string; billRef: string
  netPaise: number; grossPaise: number; outstandingPaise: number
  settlements: Payment[]
  items: { product: string; units: number; ratePaise: number; netPaise: number }[]
}
export type Snapshot = {
  company: string
  version: string; sourceSha256: string
  period: { start: string; end: string }
  accounts: Record<string, { group: string; openingPaise: number }>
  vouchers: Record<string, {
    type: string; date: string; postings: { ledger: string; signedPaise: number }[]
  }>
  buyers: { name: string; openingPaise: number; outstandingPaise: number }[]
  invoices: Invoice[]
  unallocatedReceipts: Payment[]
  stock: { name: string; openingPaise: number; closingPaise: number }[]
  monthlyCash: { month: string; inflowPaise: number; outflowPaise: number; closingPaise: number }[]
  monthlySales: { month: string; netSalesPaise: number; invoiceIds: string[] }[]
  debtEntries: { date: string; voucherId: string; principalPaidPaise: number; interestPaidPaise: number }[]
  closingDebtPaise: number; annualNetSalesPaise: number; openingLedgerDifferencePaise: number
  reconciliation: { ledgerPaise: number; billedPaise: number; collectedPaise: number; openingPaise: number }
  warnings: { code: string; voucherId: string; differencePaise?: number }[]
}

export function sum<T>(rows: T[], value: (row: T) => number) {
  const total = rows.reduce((s, r) => s + value(r), 0)
  if (!Number.isSafeInteger(total)) throw new RangeError('Unsafe integer total')
  return total
}

export const percent = (part: number, total: number) =>
  total === 0 ? null : 100 * part / total

export const days = (start: string, end: string) =>
  (Date.parse(end) - Date.parse(start)) / 86400000

export function entries(c: Snapshot, group: string) {
  const opening = Object.entries(c.accounts).filter(([, a]) => a.group === group)
  const postings = Object.entries(c.vouchers).flatMap(([id, v]) =>
    v.postings.filter(p => {
      const account = c.accounts[p.ledger]
      if (!account) throw new Error('Missing posting account')
      return account.group === group
    })
      .map(p => ({ ...p, id, date: v.date })))
  const openingPaise = sum(opening, ([, a]) => a.openingPaise)
  const signedPaise = sum(postings, p => p.signedPaise)
  return { openingPaise, signedPaise, closingPaise: openingPaise + signedPaise,
    postings, sources: [...opening.map(([name]) => 'ledger:' + name), ...postings.map(p => p.id)] }
}

// Evidence stays private. Only the authorised adapter may expose approved fields.
export function metric<T>(c: Snapshot, metricId: string, value: T, sources: string[],
  status: 'calculated' | 'estimate' | 'scenario' | 'unavailable' = 'calculated',
  limitations: string[] = []) {
  return { metricId, status, period: c.period, sourceSha256: c.sourceSha256,
    methodKey: 'finance.' + metricId, units: { money: 'INR paise', percent: '%', days: 'days', coverage: 'x' },
    value, limitations, evidence: [...new Set(sources)] }
}

export function invoiceSources(invoices: Invoice[]) {
  return invoices.flatMap(i => [i.invoiceId, ...i.settlements.map(p => p.receiptId)])
}
