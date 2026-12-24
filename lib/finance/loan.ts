import { cashFlow, obligations } from './cash'
import { metric } from './source'
import type { Snapshot } from './source'

// Fixed challenge input, not a historical transaction. Rates are annual basis points.
export const principalPaise = 45_00_000 * 100

export function emiPaise(annualRateBps: number, termMonths: number) {
  if (!Number.isInteger(annualRateBps) || annualRateBps < 0 || annualRateBps > 4000 ||
      !Number.isInteger(termMonths) || termMonths < 12 || termMonths > 120)
    throw new RangeError('Expected 0–4000 basis points and 12–120 whole months')
  // Exact fraction for r = bps / 120000. Round once to the nearest positive paisa.
  const rate = BigInt(annualRateBps), n = BigInt(termMonths), base = BigInt(120000)
  const growth = (base + rate) ** n
  const numerator = BigInt(principalPaise) * (annualRateBps ? rate * growth : BigInt(1))
  const denominator = annualRateBps ? base * (growth - base ** n) : n
  return Number((numerator + denominator / BigInt(2)) / denominator)
}

export function replayLoan(c: Snapshot, annualRateBps: number, termMonths: number) {
  const cash = cashFlow(c), debt = obligations(c)
  const value = replayBalances(cash.value.monthly, debt.value.servicePaise, annualRateBps, termMonths)
  return metric(c, 'replay', value, [...cash.evidence, ...debt.evidence],
    'scenario', ['machineAssumptions', 'historicalOnly'])
}

// Pure scenario math also usable with already disclosed balances in the offline test fixture.
export function replayBalances(monthly: { month:string; openingPaise:number; closingPaise:number }[],
  servicePaise:number, annualRateBps:number, termMonths:number) {
  const payment = emiPaise(annualRateBps, termMonths)
  if (monthly.length !== 12 || !Number.isSafeInteger(servicePaise) ||
      monthly.some(m => !Number.isSafeInteger(m.openingPaise) || !Number.isSafeInteger(m.closingPaise)))
    throw new RangeError('Invalid replay inputs')
  const months = monthly.map(({ month, closingPaise }, index) => ({
    month, recordedPaise: closingPaise, adjustedPaise: closingPaise - (index + 1) * payment
  }))
  const first = monthly[0], last = monthly.at(-1), finalReplay = months.at(-1)
  if (!first || !last || !finalReplay) throw new RangeError('Missing replay balances')
  const weakest = months.reduce((a,b) => a.adjustedPaise <= b.adjustedPaise ? a : b)
  // Existing service is already in historical cash. Add it back only for coverage.
  const preServicePaise = last.closingPaise - first.openingPaise + servicePaise
  const combinedServicePaise = servicePaise + months.length * payment
  const coverage = combinedServicePaise > 0 ? preServicePaise / combinedServicePaise : null
  return { principalPaise, annualRateBps, termMonths, emiPaise: payment,
    months, weakest, negativeMonths: months.filter(m => m.adjustedPaise < 0).length,
    adjustedClosingPaise: finalReplay.adjustedPaise,
    preServicePaise, existingServicePaise: servicePaise, combinedServicePaise, coverage }
}
