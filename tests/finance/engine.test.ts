import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { expect, test } from 'vitest'
import * as finance from '../../lib/finance'

const c: finance.Snapshot = JSON.parse(readFileSync('data/generated/case.json', 'utf8'))

test('summary projections omit buyer identities, bank names and underlying references', () => {
  const summaries = [finance.monthlySalesSummary(c), finance.salesChangeSummary(c,'2026-05','2026-06'),
    finance.unpaidSummary(c), finance.concentrationSummary(c), finance.repaymentSummary(c,1200,60)]
  expect(finance.repaymentSummary(c,1200,60).cash.value).not.toHaveProperty('daily')
  const text = JSON.stringify(summaries)
  for (const name of Object.keys(c.accounts)) expect(text).not.toContain(name)
  for (const item of c.stock) expect(text).not.toContain(item.name)
  const withNames = JSON.stringify([summaries, finance.customerDetails(c)])
  expect(withNames).toContain('Sunrise Agro Equipment')
  expect(withNames).not.toMatch(/SGP\/|RC-|PI-|PY-|sourceSha256|invoiceIds|evidence/)
})

test('method, risk and limitation messages available in all three locales', () => {
  const packs = ['en','hi','mr'].map(locale =>
    JSON.parse(readFileSync('messages/' + locale + '/finance.json', 'utf8')))
  const q = finance.quality(c)
  const metrics = [q, ...Object.values(finance.riskIndicators(c,1200,60)), finance.operatingEstimates(c),
    finance.receivables(c), finance.billDetail(c,'SGP/2512/0001'), finance.revenue(c),
    finance.salesDip(c).june, finance.collections(c), finance.cashFlow(c),
    finance.delayReceipt(c,'RC-0198','2026-12-10')]
  const keys = [...metrics.flatMap(m => [m.metricId,...m.limitations]), ...q.value.issues.map(i => i.code)]
  for (const pack of packs) {
    expect(Object.keys(pack).sort()).toEqual(Object.keys(packs[0]).sort())
    for (const key of keys) expect(pack[key]?.trim().length).toBeGreaterThan(0)
  }
})

test('snapshot matches the original XML and reconciles to postings', () => {
  expect(c.sourceSha256).toBe(createHash('sha256')
    .update(readFileSync('provided/shree_ganesh_polymers_tally.xml')).digest('hex'))
  expect(Object.keys(c.vouchers)).toHaveLength(761)
  expect(finance.receivables(c).value).toMatchObject({ ledgerPaise: 1057747339, count: 34,
    openPaise: 1057747339, unappliedPaise: 0 })
  expect(finance.receivables(c).value.bands.map(b => b.outstandingPaise))
    .toEqual([645107534, 289013093, 50151180, 73475532])
})

test('age boundaries and payment allocation preserve the receivables control total', () => {
  const copy = structuredClone(c)
  const ages = [30,31,60,61,90,91]
  const open = copy.invoices.filter(i => i.outstandingPaise>0)
  for (const [i,bill] of open.entries()) {
    const age=ages[i]??0
    bill.issuedOn=new Date(Date.parse(copy.period.end)-age*86400000).toISOString().slice(0,10)
  }
  const ar=finance.unpaidSummary(copy).value
  expect(ar.bands.map(b=>b.count)).toEqual([open.length-5,2,2,1])
  expect(ar.bands.reduce((sum,b)=>sum+b.outstandingPaise,0)).toBe(ar.ledgerPaise)
})

test('misleading or unsupported questions cannot manufacture record facts',()=>{
  expect(()=>finance.invoiceEvidence(c,'UNKNOWN')).toThrow()
  expect(()=>finance.salesChangeSummary(c,'2026-11','2026-12')).toThrow()
  expect(finance.customerDetails(c).value.every(b=>b.overdueDays===null)).toBe(true)
  expect(finance.salesChangeSummary(c,'2026-05','2026-06').limitations).toContain('causeUnknown')
  expect(finance.operatingEstimates(c).value.netProfitPaise).toBeNull()
})

test('final settlement determines the paid interval, open dates do not imply overdue', () => {
  const id = 'SGP/2512/0001'
  expect(finance.billDetail(c,id).value).toMatchObject({ settlementDays: 39, outstandingPaise: 0 })
  const evidence = finance.invoiceEvidence(c,id)
  expect(evidence.value).toMatchObject({rounding:true, settlementDays:39, ageDays:null, paidPaise:46711067})
  expect(evidence.evidence).toEqual([id,'RC-0001'])
  expect(evidence.value.payments[0]?.paidPaise).toBe(46711067)
  expect(JSON.stringify(evidence)).not.toContain('Bank')
  const copy = structuredClone(c)
  const invoice = copy.invoices.find(i => i.invoiceId === id)!
  const first = invoice.settlements[0]
  if (!first) throw new Error("Missing fixture settlement")
  first.paidPaise -= 100
  invoice.outstandingPaise = 100
  expect(finance.billDetail(copy,id).value).toMatchObject({status:'partial', settlementDays:null, overdueDays:null})
  invoice.settlements.push({...first, paidPaise:100, paidOn:'2026-01-16'})
  invoice.outstandingPaise = 0
  expect(finance.billDetail(copy,id).value.settlementDays).toBe(41)
})

test('collection priority, oldest and largest are different', () => {
  const rows = finance.collections(c).value.rows
  expect(rows).toHaveLength(12)
  expect(rows.filter(r => r.openPaise)).toHaveLength(11)
  expect(rows[0]).toMatchObject({ name:'Sunrise Agro Equipment', over60Paise:102672744,
    oldestDays:115, medianPaidDays:49 })
  expect(rows[0]?.priorityInvoiceIds).toHaveLength(4)
  expect(finance.collections(c,'oldest').value.rows[0]?.oldestDays).toBe(119)
  expect(finance.collections(c,'largest').value.rows[0]?.outstandingPaise).toBe(255515961)
})

test('top three by net sales and anonymous concentration', () => {
  const top = finance.collections(c).value.rows.sort((a,b) => b.netSalesPaise-a.netSalesPaise).slice(0,3)
  expect(top.map(r => r.medianPaidDays)).toEqual([43,45,36])
  expect(top.map(r => r.oldestDays)).toEqual([44,49,27])
  expect(top.reduce((s,r) => s+r.netSalesPaise,0)).toBe(3142756450)
  const aggregate = finance.concentration(c).value
  expect(aggregate.topThreePercent).toBeCloseTo(47.92,2)
  expect(Object.keys(aggregate)).toEqual(['topThreePercent'])
})

test('June decline, July comparison bases, recovery and anonymity', () => {
  const sales = finance.revenue(c).value
  expect(sales.annualNetSalesPaise).toBe(6557806250)
  expect(sales.lowest.month).toBe('2026-06')
  const dip = finance.salesDip(c)
  expect(dip.june.value.changePercent).toBeCloseTo(-12.22,2)
  expect(dip.julyVsMay.value.changePercent).toBeCloseTo(-10.82,2)
  expect(dip.julyVsJune.value.changePaise).toBe(7454750)
  expect(dip.august.value.toPaise).toBe(541447700)
  expect(dip.june.value.contributions).toEqual([])
  expect(finance.salesChange(c,'2026-05','2026-05','buyer').value.contributions[0]?.contributionPercent).toBeNull()
})

test('product and buyer changes reconcile to the same total', () => {
  for (const detail of ['product','buyer'] as const) {
    const june = finance.salesDip(c,detail).june.value
    expect(june.fromUnits).toBe(246199)
    expect(june.toUnits).toBe(201937)
    expect(june.contributions.reduce((s,r) => s+r.changePaise,0)).toBe(-65098750)
    if (detail === 'product') {
      expect(june.contributions[0]).toMatchObject({name:'Switch housing (PC)', changePaise:-20757600})
    }
    if (detail === 'buyer') {
      const ashoka = june.contributions.find(r => r.name.startsWith('Ashoka'))!
      expect(ashoka.changePaise).toBe(-23065950)
      expect(ashoka.contributionPercent).toBeCloseTo(35.43,2)
    }
  }
})

test('debt and supplier roll forwards', () => {
  const d = finance.obligations(c).value
  expect(d).toMatchObject({ openingDebtPaise:280000000, principalPaidPaise:132000000,
    closingDebtPaise:148000000, interestPaidPaise:25242600, supplierClosingPaise:351202928 })
  expect(d.supplierOpeningPaise+d.supplierBilledPaise-d.supplierPaidPaise).toBe(d.supplierClosingPaise)
})

test('daily calendar and monthly movement include physical cash', () => {
  const flow = finance.cashFlow(c).value
  expect(flow.daily).toHaveLength(365)
  expect(flow.negativeDays).toBe(33)
  expect(flow.lowest).toMatchObject({date:'2026-01-20', closingPaise:-135543316})
  expect(flow.openingPaise).toBe(249800000)
  expect(flow.closingPaise).toBe(673869435)
  expect(flow.daily.at(-1)?.netPaise).toBe(0)
  expect(flow.monthly.map(m => m.closingPaise)).toEqual(c.monthlyCash.map(m => m.closingPaise))
})

test('EMI bounds and zero interest', () => {
  expect(finance.emiPaise(0,60)).toBe(7500000)
  expect(finance.emiPaise(1200,36)).toBe(14946439)
  for (const [rate,n] of [[-1,60],[4001,60],[1200,0],[1200,60.5],[NaN,60],[12,121]] as const)
    expect(() => finance.emiPaise(rate,n)).toThrow()
})

test('historical replay subtracts only the new loan', () => {
  const r = finance.replayLoan(c,1200,60).value
  expect(r).toMatchObject({ emiPaise:10010001, preServicePaise:581312035,
    combinedServicePaise:277362612, negativeMonths:1, adjustedClosingPaise:553749423 })
  expect(r.weakest).toEqual({ month:'2026-01', recordedPaise:8574182, adjustedPaise:-11445820 })
  expect(r.coverage).toBeCloseTo(2.10,2)
})

test('delay shifts only cash timing and open exposure, preserving the original', () => {
  const before = JSON.stringify(c)
  const delayed = finance.delayReceipt(c,'RC-0198','2026-12-10').value
  expect(delayed).toMatchObject({closingPaise:625979489, delayedPaise:47889946,
    closingReceivablesPaise:1105637285, annualNetSalesPaise:6557806250})
  expect(finance.delayReceipt(c,'RC-0198','2026-11-28').value.closingPaise).toBe(673869435)
  expect(() => finance.delayReceipt(c,'RC-0198','2026-11-31')).toThrow()
  expect(JSON.stringify(c)).toBe(before)
})

test('estimated operating profit excludes finance charges', () => {
  const e = finance.operatingEstimates(c)
  expect(e.status).toBe('estimate')
  expect(e.value).toMatchObject({stockChangePaise:27959000, ebitdaPaise:1267200650,
    workingCapitalPaise:1040363411, netProfitPaise:null})
  expect(e.value.marginPercent).toBeCloseTo(19.32,2)
})

test('quality and risks retain evidence', () => {
  const q = finance.quality(c).value
  expect(q.issues.filter(i => i.code === 'rounding')).toHaveLength(16)
  expect(q.roundingDifferencePaise).toBe(12)
  const r = finance.riskIndicators(c,1200,60)
  expect(r.unpaid.value.over60Paise).toBe(123626712)
  for (const item of [...Object.values(r), finance.quality(c), finance.operatingEstimates(c)]) {
    for (const ref of item.evidence) {
      const found = ref.startsWith('ledger:') ? c.accounts[ref.slice(7)] :
        ref.startsWith('stock:') ? c.stock.find(s => s.name === ref.slice(6)) : c.vouchers[ref]
      if (!found) throw new Error('Missing source ' + ref)
    }
  }
})
