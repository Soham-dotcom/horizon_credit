import type {AuthorizedCaseView, DisclosableValue, DisclosureCategory, ProjectedApplicationView} from '@/lib/contracts'
import type {Category,ReviewData,Section} from './model'

export const disclosure = {
  sales:'monthly_sales', concentration:'buyer_concentration', unpaid:'unpaid_bills',
  buyers:'customer_detail', cash:'debt_and_cash', bills:'invoice_evidence'
} as const satisfies Record<Category,DisclosureCategory>

function section<T,U>(field:DisclosableValue<T>, project:(v:T)=>U):Section<U>{
  if(field.status==='present') return {state:'shared',value:project(field.value)}
  return {state:field.status==='withheld'?'hidden':field.status}
}

const bands = {'0_30':[0,30], '31_60':[31,60], '61_90':[61,90], '91_plus':[91,null]} as const

export function projectReview(a:ProjectedApplicationView,c:AuthorizedCaseView):ReviewData{
  if(a.viewerRole!=='lender'||c.viewerRole!=='lender'||c.isOwnerPreview||a.status==='draft'||
     a.caseId!==c.caseId||a.status!==c.applicationStatus||a.scopeRevision!==c.scopeRevision||
     a.pendingRequests.length!==c.pendingRequestCount) throw new Error('Inconsistent lender views')
  return reviewData(a.terms,c)
}

export function reviewData(terms:ProjectedApplicationView['terms'],
  c:Pick<AuthorizedCaseView,'businessName'|'reportingPeriod'|'sections'>):ReviewData{
  const s=c.sections
  let contributions:ReviewData['contributions']
  if(s.customerDetail.status==='present'&&s.monthlySales.status==='present'&&s.monthlySales.value.includesBuyerBreakdown){
    const may=s.monthlySales.value.months.find(m=>m.month==='2026-05')
    const june=s.monthlySales.value.months.find(m=>m.month==='2026-06')
    const from=may?.customerSalesPaise,to=june?.customerSalesPaise
    if(may&&june&&from&&to){
      const delta=june.netSalesPaise-may.netSalesPaise
      contributions=[...new Set([...Object.keys(from),...Object.keys(to)])].map(name=>{
        const changePaise=(to[name]??0)-(from[name]??0)
        return {name,changePaise,contributionPercent:delta?100*changePaise/delta:null}
      }).sort((x,y)=>Math.abs(y.changePaise)-Math.abs(x.changePaise))
    }
  }
  const bills=section(s.invoiceEvidence,({invoices})=>invoices.map(i=>({
    invoiceId:i.invoiceId,buyer:i.customerName,issuedOn:i.issuedOn,grossPaise:i.grossPaise,
    outstandingPaise:i.outstandingPaise,paidPaise:i.paidPaise,settlementDays:i.settlementDays,
    ageDays:i.outstandingPaise?i.ageDaysAtCutoff:null,
    rounding:i.warnings.some(w=>w.code==='ONE_PAISA_ROUNDING'),
    payments:i.allocations.map(p=>({receiptId:p.receiptId,paidOn:p.allocatedOn,paidPaise:p.amountPaise}))
  })))
  return {
    company:c.businessName,period:{start:c.reportingPeriod.startDate,end:c.reportingPeriod.endDate},
    principalPaise:terms.principalPaise,rateBps:terms.annualRateBps,termMonths:terms.termMonths,
    contributions,bills,rounding:bills.state==='shared'?bills.value.filter(b=>b.rounding).length:undefined,
    sales:section(s.monthlySales,v=>{
      const months=v.months.map(({month,netSalesPaise},i)=>{
        const prior=v.months[i-1]?.netSalesPaise
        const changePaise=prior===undefined?null:netSalesPaise-prior
        return {month,netSalesPaise,changePaise,changePercent:prior&&changePaise!==null?100*changePaise/prior:null}
      })
      if(!months.length)throw new Error('Missing sales months')
      return {months,annualNetSalesPaise:v.annualNetSalesPaise,
        averageMonthlyPaise:Math.round(v.annualNetSalesPaise/months.length),
        lowest:months.reduce((x,y)=>x.netSalesPaise<=y.netSalesPaise?x:y),
        highest:months.reduce((x,y)=>x.netSalesPaise>=y.netSalesPaise?x:y)}
    }),
    concentration:section(s.buyerConcentration,v=>v.topThreeShareBps===null?null:v.topThreeShareBps/100),
    buyers:section(s.customerDetail,v=>v.customers.map(b=>({
      name:b.customerName,netSalesPaise:b.netSalesPaise,outstandingPaise:b.outstandingPaise,
      medianPaidDays:b.medianSettlementDays,oldestDays:b.oldestOpenAgeDays,over60Paise:b.olderThan60DaysPaise
    }))),
    unpaid:section(s.unpaidBills,v=>({openPaise:v.totalOutstandingPaise,count:v.openInvoiceCount,
      bands:v.ageBands.map(b=>({minDays:bands[b.band][0],maxDays:bands[b.band][1],
        count:b.billCount,outstandingPaise:b.outstandingPaise}))})),
    cash:section(s.debtAndCash,({monthlyCash,debt:d,closingCashPaise})=>{
      const openingPaise=monthlyCash[0]?.openingCashPaise
      if(openingPaise===undefined)throw new Error('Missing opening balance')
      const lows=monthlyCash.flatMap(m=>m.lowestDailyCashDate&&m.lowestDailyCashPaise!==undefined?
        [{date:m.lowestDailyCashDate,closingPaise:m.lowestDailyCashPaise}]:[])
      const monthly=monthlyCash.map(m=>({month:m.month,openingPaise:m.openingCashPaise,
        closingPaise:m.closingCashPaise,inflowPaise:m.receiptsPaise,outflowPaise:m.paymentsPaise,
        netPaise:m.receiptsPaise-m.paymentsPaise}))
      return {flow:{monthly,openingPaise,closingPaise:closingCashPaise,netPaise:closingCashPaise-openingPaise,
        lowest:lows.length===monthly.length?lows.reduce((x,y)=>x.closingPaise<=y.closingPaise?x:y):undefined},
        debt:{openingDebtPaise:d.openingPrincipalPaise,closingDebtPaise:d.closingPrincipalPaise,
          principalPaidPaise:d.principalPaidPaise,interestPaidPaise:d.interestPaidPaise,
          servicePaise:d.principalPaidPaise+d.interestPaidPaise,supplierClosingPaise:d.supplierPayablesPaise}}
    })
  }
}
