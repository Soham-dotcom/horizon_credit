import type * as F from '../../lib/finance'

export type Locale = 'en' | 'hi' | 'mr'
export type Section<T> = { state:'shared'; value:T } | { state:'hidden'|'missing'|'invalid' }
type Loan = ReturnType<typeof F.repaymentSummary>
type Flow = Loan['cash']['value']
type Debt = Loan['obligations']['value']
type Buyer = ReturnType<typeof F.customerDetails>['value'][number]
type Unpaid = ReturnType<typeof F.unpaidSummary>['value']
type Bill = ReturnType<typeof F.invoiceEvidence>['value'] & { buyer:string }
export type ReviewData = {
  company: string
  period: { start:string; end:string }
  principalPaise: number
  rateBps: number
  termMonths: number
  sales: Section<ReturnType<typeof F.revenue>['value']>
  contributions?: { name:string; changePaise:number; contributionPercent:number|null }[]
  concentration: Section<number|null>
  buyers: Section<Omit<Buyer,'paidCount'|'over90Paise'|'overdueDays'>[]>
  unpaid: Section<Pick<Unpaid,'count'|'bands'|'openPaise'> & Partial<Unpaid>>
  cash: Section<{ flow:Omit<Flow,'negativeDays'|'lowest'> & {negativeDays?:number; lowest?:{date:string; closingPaise:number}}
    debt:Omit<Debt,'supplierOpeningPaise'|'supplierBilledPaise'|'supplierPaidPaise'|'payments'> & {payments?:Debt['payments']} }>
  bills: Section<Bill[]>
  rounding?: number
  qualityFlags?: {identity:boolean; openingGap:boolean}
  stress?: Pick<ReturnType<typeof F.delayReceipt>['value'],
    'receiptId'|'originalDate'|'newDate'|'delayedPaise'|'closingPaise'>
}
export const categories = ['sales','concentration','unpaid','buyers','cash','bills'] as const
export type Category = typeof categories[number]
export type Draft = { kind:'request'|'decision'; choice:string; reason:string; conditions:string; nextAction?:string; refusalRationale?:string }
export type ReviewSession = {
  // Supplied only by a server-authorised adapter. Remount on case or permission revision.
  revision:string
  data:ReviewData
  // Only generated offline fixtures can opt into local printing.
  live?:boolean
  start?:()=>void
  refresh?:()=>void
  history?:{topic:string;reason:string;status:'pending'|'approved'|'declined';note?:string}[]
  decision?:{ownerVisibleReason:string;nextActionForOwner:string;conditions:string[];refusalRationale?:string}
  localPrint?:boolean
  language?:Locale
  onLanguage?:(locale:Locale)=>void
  status:'preview'|'submitted'|'reviewing'|'requested'|'responded'|'approved'|'conditional'|'declined'
  // Adapter must pass explicit refusals. Hidden data alone says nothing about refusal.
  refused?:(Category|typeof externalQuestions[number])[]
  pending?:(Category|typeof externalQuestions[number])[]
  submit?:(draft:Draft, revision:string)=>Promise<void>
  simulate?:(rateBps:number, months:number, revision:string)=>Promise<ReturnType<typeof F.replayLoan>['value']>
}

export const externalQuestions=['bank','schedule','machine','payments','identity'] as const
export function requestOptions(session:ReviewSession){
  return [...categories.filter(k=>session.data[k].state==='hidden'&&!session.pending?.includes(k)), ...externalQuestions.filter(k=>!session.pending?.includes(k))]
}
