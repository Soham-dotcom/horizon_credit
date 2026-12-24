import { days, invoiceSources, metric, percent, sum } from './source'
import type { Invoice, Snapshot } from './source'

function median(values: number[]) {
  if (!values.length) return null
  values.sort((a, b) => a - b)
  const mid = Math.floor(values.length / 2)
  const upper = values[mid], lower = values[values.length - 1 - mid]
  if (upper === undefined || lower === undefined) throw new RangeError('Missing median value')
  return (upper + lower) / 2
}

function describe(i: Invoice, end: string) {
  const last = i.settlements.at(-1)
  const open = i.outstandingPaise > 0
  return { ...i, status: open ? (last ? 'partial' : 'open') : 'settled',
    paidPaise: sum(i.settlements, p => p.paidPaise),
    ageDays: open ? days(i.issuedOn, end) : null,
    settlementDays: !open && last ? days(i.issuedOn, last.paidOn) : null,
    dueDate: null, overdueDays: null }
}

export function billDetail(c: Snapshot, invoiceId: string) {
  const invoice = c.invoices.find(i => i.invoiceId === invoiceId)
  if (!invoice) throw new RangeError('Unknown invoice')
  return metric(c, 'bill', describe(invoice, c.period.end), invoiceSources([invoice]),
    'calculated', ['termsUnknown'])
}

export function receivables(c: Snapshot) {
  const open = c.invoices.filter(i => i.outstandingPaise > 0)
  const bands = ([[0, 30], [31, 60], [61, 90], [91, null]] as const).map(([minDays, maxDays]) => {
    const bills = open.filter(i => {
      const age = days(i.issuedOn, c.period.end)
      return age >= minDays && (maxDays === null || age <= maxDays)
    })
    return { minDays, maxDays, count: bills.length, outstandingPaise: sum(bills, i => i.outstandingPaise) }
  })
  const openPaise = sum(open, i => i.outstandingPaise)
  const unappliedPaise = sum(c.unallocatedReceipts, p => p.paidPaise)
  const { openingPaise, ledgerPaise, billedPaise, collectedPaise } = c.reconciliation
  if (openingPaise + openPaise - unappliedPaise !== ledgerPaise ||
      openingPaise + billedPaise - collectedPaise !== ledgerPaise)
    throw new Error('Unreconciled receivables')
  return metric(c, 'receivables', { openPaise, count: open.length, bands, ledgerPaise,
    openingPaise, unappliedPaise, billedPaise, collectedPaise },
    [...invoiceSources(c.invoices), ...c.unallocatedReceipts.map(p => p.receiptId),
      ...c.buyers.map(b => 'ledger:' + b.name)], 'calculated', ['termsUnknown'])
}

export function collections(c: Snapshot, order: 'priority' | 'oldest' | 'largest' = 'priority') {
  const rows = c.buyers.map(b => {
    const invoices = c.invoices.filter(i => i.buyer === b.name)
    const bills = invoices.map(i => describe(i, c.period.end))
    const paid = bills.flatMap(i => i.settlementDays === null ? [] : [i.settlementDays])
    const open = bills.filter(i => i.outstandingPaise > 0).sort((a, b) => a.issuedOn.localeCompare(b.issuedOn))
    const older = (limit: number) => open.filter(i => (i.ageDays ?? 0) > limit)
    const credits = c.unallocatedReceipts.filter(p => p.buyer === b.name)
    const openPaise = sum(open, i => i.outstandingPaise)
    const unappliedPaise = sum(credits, p => p.paidPaise)
    if (openPaise + b.openingPaise - unappliedPaise !== b.outstandingPaise)
      throw new Error('Customer ledger mismatch')
    const netSalesPaise = sum(invoices, i => i.netPaise)
    return { ...b, netSalesPaise, salesPercent: percent(netSalesPaise, c.annualNetSalesPaise),
      paidCount: paid.length, medianPaidDays: median(paid), openCount: open.length,
      oldestOpenDate: open[0]?.issuedOn ?? null, oldestDays: open[0]?.ageDays ?? null,
      over60Paise: sum(older(60), i => i.outstandingPaise),
      over90Paise: sum(older(90), i => i.outstandingPaise),
      openPaise, unappliedPaise, overdueDays: null,
      openInvoiceIds: open.map(i => i.invoiceId), priorityInvoiceIds: older(60).map(i => i.invoiceId) }
  })
  rows.sort((a, b) =>
    (order === 'priority' ? b.over60Paise - a.over60Paise : 0) ||
    (order === 'largest' ? b.outstandingPaise - a.outstandingPaise : 0) ||
    (b.oldestDays ?? -1) - (a.oldestDays ?? -1) ||
    b.outstandingPaise - a.outstandingPaise || a.name.localeCompare(b.name, 'en'))
  return metric(c, 'collections', { order, rows }, receivables(c).evidence, 'calculated', ['termsUnknown'])
}

export function concentration(c: Snapshot) {
  const top = collections(c).value.rows.sort((a, b) => b.netSalesPaise - a.netSalesPaise).slice(0, 3)
  const combined = sum(top, b => b.netSalesPaise)
  // Aggregate permission permits the percentage alone. Named rows need separate access.
  return metric(c, 'concentration', { topThreePercent: percent(combined, c.annualNetSalesPaise) },
    c.invoices.map(i => i.invoiceId))
}
