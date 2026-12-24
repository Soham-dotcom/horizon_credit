// Local test cases only. No permission decisions, raw XML, or Snapshot in the browser.
import * as f from '../../lib/finance'
import type { ReviewData } from '../../components/review/model'

export function fixture(c:f.Snapshot, variant:string):ReviewData {
  const hidden = {state:'hidden'} as const
  const base:ReviewData = {
    company:c.company, period:c.period, principalPaise:f.principalPaise, rateBps:1200, termMonths:60,
    sales:hidden, concentration:hidden, unpaid:hidden, cash:hidden, buyers:hidden, bills:hidden
  }
  const shared = <T>(value:T) => ({state:'shared', value} as const)
  if (variant === 'empty') return base
  if (variant === 'errors') return {...base,sales:{state:'invalid'},cash:{state:'missing'},
    concentration:shared(0),unpaid:shared({ ...f.unpaidSummary(c).value, bands:[], count:0, openPaise:0, ledgerPaise:0 })}
  const loan = f.repaymentSummary(c,base.rateBps,base.termMonths)
  const summary:ReviewData = {...base, sales:shared(f.monthlySalesSummary(c).value),
    concentration:shared(f.concentrationSummary(c).value.topThreePercent),
    unpaid:shared(f.unpaidSummary(c).value),cash:shared({flow:loan.cash.value,debt:loan.obligations.value})}
  if (variant === 'summary') return summary
  const named = {...summary, buyers:shared(f.customerDetails(c).value),
    contributions:f.salesDip(c,'buyer').june.value.contributions.map(
      ({name,changePaise,contributionPercent})=>({name,changePaise,contributionPercent}))}
  if (variant === 'customers') return named
  if (variant !== 'full') throw new Error('Unknown fixture')
  const { receiptId, originalDate, newDate, delayedPaise, closingPaise } =
    f.delayReceipt(c,'RC-0198','2026-12-10').value
  const issues = new Set(f.quality(c).value.issues.map(i=>i.code))
  return {...named, qualityFlags:{identity:issues.has('identity'),openingGap:issues.has('openingGap')},
    bills:shared(c.invoices.map(i => ({buyer:i.buyer,...f.invoiceEvidence(c,i.invoiceId).value}))),
    rounding:c.warnings.filter(w => w.code==='rounding').length,
    stress:{ receiptId, originalDate, newDate, delayedPaise, closingPaise }}
}
