import { entries, metric, sum } from './source'
import type { Snapshot } from './source'

export function obligations(c: Snapshot) {
  const loan = entries(c, 'Secured Loans')
  const suppliers = entries(c, 'Sundry Creditors')
  const principalPaidPaise = sum(c.debtEntries, d => d.principalPaidPaise)
  const interestPaidPaise = sum(c.debtEntries, d => d.interestPaidPaise)
  if (loan.openingPaise - principalPaidPaise !== c.closingDebtPaise ||
      loan.closingPaise !== c.closingDebtPaise) throw new Error('Debt mismatch')
  return metric(c, 'obligations', { openingDebtPaise: loan.openingPaise,
    closingDebtPaise: loan.closingPaise, principalPaidPaise, interestPaidPaise,
    servicePaise: principalPaidPaise + interestPaidPaise,
    supplierOpeningPaise: suppliers.openingPaise, supplierClosingPaise: suppliers.closingPaise,
    supplierBilledPaise: sum(suppliers.postings, p => Math.max(0, p.signedPaise)),
    supplierPaidPaise: sum(suppliers.postings, p => Math.max(0, -p.signedPaise)),
    payments: c.debtEntries.map(({date, principalPaidPaise, interestPaidPaise}) =>
      ({date, principalPaidPaise, interestPaidPaise})) },
    [...loan.sources, ...suppliers.sources, ...c.debtEntries.map(d => d.voucherId)], 'calculated',
    ['scheduleUnknown'])
}

type Delay = { receiptId: string; newDate: string }
function reconstruct(c: Snapshot, delay?: Delay) {
  const bank = entries(c, 'Bank Accounts'), cash = entries(c, 'Cash-in-Hand')
  const openingPaise = -bank.openingPaise - cash.openingPaise
  const movements = new Map<string, number>()
  let delayedPaise = 0
  for (const p of [...bank.postings, ...cash.postings]) {
    const moved = delay && p.id === delay.receiptId
    const day = moved ? delay.newDate : p.date
    if (moved) delayedPaise -= p.signedPaise
    movements.set(day, (movements.get(day) ?? 0) - p.signedPaise)
  }
  const daily = []
  const monthly = []
  let closingPaise = openingPaise, monthOpen = openingPaise, inflow = 0, outflow = 0
  // Iterate every UTC date, including days without postings. No intraday order is implied.
  for (let t = Date.parse(c.period.start); t <= Date.parse(c.period.end); t += 86400000) {
    const day = new Date(t).toISOString().slice(0,10)
    const delta = movements.get(day) ?? 0
    closingPaise += delta
    daily.push({ date: day, netPaise: delta, closingPaise })
    const next = new Date(t + 86400000).toISOString().slice(0,10)
    if (day === c.period.end || next.endsWith('-01')) {
      const month = day.slice(0,7)
      const recorded = c.monthlyCash.find(row => row.month === month)
      if (!recorded || (!delay && closingPaise !== recorded.closingPaise))
        throw new Error('Cash mismatch for ' + month)
      inflow = recorded.inflowPaise
      outflow = recorded.outflowPaise
      if (delay) {
        const receipt = c.vouchers[delay.receiptId]
        if (!receipt) throw new RangeError('Unknown delayed receipt')
        if (receipt.date.startsWith(month)) inflow -= delayedPaise
        if (delay.newDate.startsWith(month) && delay.newDate <= c.period.end) inflow += delayedPaise
      }
      if (monthOpen + inflow - outflow !== closingPaise) throw new Error('Movement mismatch')
      monthly.push({ month, openingPaise: monthOpen, inflowPaise: inflow, outflowPaise: outflow,
        netPaise: closingPaise - monthOpen, closingPaise })
      monthOpen = closingPaise
    }
  }
  const lowest = daily.reduce((a,b) => a.closingPaise <= b.closingPaise ? a : b)
  const negativeDays = daily.filter(d => d.closingPaise < 0).length
  return { value: { openingPaise, closingPaise, netPaise: closingPaise - openingPaise,
    daily, monthly, lowest, negativeDays }, sources: [...bank.sources, ...cash.sources], delayedPaise }
}

export function cashFlow(c: Snapshot) {
  const flow = reconstruct(c)
  return metric(c, 'cash', flow.value, flow.sources, 'calculated', ['bankUnknown'])
}

export function delayReceipt(c: Snapshot, receiptId: string, newDate: string) {
  const receipt = c.vouchers[receiptId]
  if (receipt?.type !== 'Receipt' || !/^\d{4}-\d{2}-\d{2}$/.test(newDate) ||
      !Number.isFinite(Date.parse(newDate)) || new Date(newDate).toISOString().slice(0,10) !== newDate ||
      newDate <= receipt.date) throw new RangeError('Expected a receipt and a later calendar date')
  const flow = reconstruct(c, { receiptId, newDate })
  const deferred = newDate > c.period.end ? flow.delayedPaise : 0
  return metric(c, 'delay', { ...flow.value, receiptId, originalDate: receipt.date, newDate,
    delayedPaise: flow.delayedPaise, closingReceivablesPaise: c.reconciliation.ledgerPaise + deferred,
    annualNetSalesPaise: c.annualNetSalesPaise },
    [...flow.sources, ...c.invoices.map(i => i.invoiceId), ...c.buyers.map(b => 'ledger:' + b.name)],
    'scenario', ['delayOnly'])
}
