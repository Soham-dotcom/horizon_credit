// Import from server routes/tools only. Never serialise the entire snapshot or a raw metric.
if (typeof window !== 'undefined') throw new Error('Financial records are server-only')

export { revenue, salesChange, salesDip } from './revenue'
export { receivables, collections, concentration, billDetail } from './collections'
export { cashFlow, obligations, delayReceipt } from './cash'
export { emiPaise, replayLoan, principalPaise } from './loan'
export { operatingEstimates } from './estimates'
export { quality, riskIndicators, invoiceEvidence } from './review'
export type { Snapshot } from './source'
export { monthlySalesSummary, salesChangeSummary, concentrationSummary, unpaidSummary,
  customerDetails, repaymentSummary } from './summaries'
