import { cashFlow, obligations } from './cash'
import { billDetail, concentration, receivables } from './collections'
import { metric, sum } from './source'
import type { Snapshot } from './source'
import { replayLoan } from './loan'

// Internal review only. The API must select authorised metrics, including any warnings.
export function quality(c: Snapshot) {
  const issues: { code: string; affects: string; severity: 'review' | 'warning'; sources: string[] }[] = []
  function add(code: string, affects: string, sources: string[], severity: 'review' | 'warning' = 'review') {
    issues.push({ code, affects, sources, severity })
  }
  for (const w of c.warnings) {
    if (w.code === 'rounding') add(w.code, 'postings', [w.voucherId], 'warning')
    else add(w.code, 'receivables', [w.voucherId])
  }
  if (c.openingLedgerDifferencePaise)
    add('openingGap', 'balanceSheet', Object.keys(c.accounts).map(k => 'ledger:' + k))
  const capital = Object.entries(c.accounts).filter(([, account]) => account.group === 'Capital Account').map(([key]) => key)
  if (!capital.some(k => /kulkarni/i.test(k))) add('identity', 'owner', capital.map(k => 'ledger:' + k))
  const flow = cashFlow(c)
  if (flow.value.negativeDays) add('bankUnknown', 'cash', flow.evidence)
  add('termsUnknown', 'overdueDays', [], 'warning')
  add('profitUnknown', 'netProfit', [], 'warning')
  add('scheduleUnknown', 'futurePayments', [], 'warning')
  return metric(c, 'quality', { issues, openingLedgerDifferencePaise: c.openingLedgerDifferencePaise,
    roundingDifferencePaise: sum(c.warnings, w => w.differencePaise ?? 0) },
    issues.flatMap(i => i.sources))
}

// Keep the permission categories separate. No composite score or credit decision.
export function riskIndicators(c: Snapshot, annualRateBps: number, termMonths: number) {
  const ar = receivables(c), flow = cashFlow(c), replay = replayLoan(c, annualRateBps, termMonths)
  const older = ar.value.bands.filter(b => b.minDays > 60)
  return {
    concentration: concentration(c),
    unpaid: metric(c, 'older', { over60Paise: sum(older, b => b.outstandingPaise),
      over90Paise: sum(older.filter(b => b.minDays > 90), b => b.outstandingPaise) }, ar.evidence, 'calculated', ['termsUnknown']),
    liquidity: metric(c, 'liquidity', { lowest: flow.value.lowest, negativeDays: flow.value.negativeDays },
      flow.evidence, 'calculated', ['bankUnknown']),
    debt: obligations(c), replay
  }
}

// Only call after checking invoice evidence and customer detail permissions.
// Never expose full postings (they contain bank identifiers).
export function invoiceEvidence(c: Snapshot, id: string) {
  const inv = billDetail(c,id).value
  const {ageDays, settlementDays, paidPaise} = inv
  const rounding = c.warnings.some(w => w.code === 'rounding' && w.voucherId === id)
  const { invoiceId, issuedOn, grossPaise, outstandingPaise } = inv
  const payments = inv.settlements.map(({receiptId, paidOn, paidPaise}) => ({receiptId, paidOn, paidPaise}))
  return metric(c, 'bill', { invoiceId, issuedOn, grossPaise, outstandingPaise, payments, paidPaise, ageDays, settlementDays, rounding },
    [invoiceId, ...payments.map(p => p.receiptId)])
}
