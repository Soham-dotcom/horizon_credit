import { entries, metric, percent, sum } from './source'
import type { Snapshot } from './source'
import { obligations } from './cash'
import { receivables } from './collections'

export function operatingEstimates(c: Snapshot) {
  const purchases = entries(c, 'Purchase Accounts')
  const direct = entries(c, 'Direct Expenses')
  const indirect = entries(c, 'Indirect Expenses')
  const debt = obligations(c), ar = receivables(c)
  const openingStockPaise = -sum(c.stock, s => s.openingPaise)
  const closingStockPaise = -sum(c.stock, s => s.closingPaise)
  const stockChangePaise = closingStockPaise - openingStockPaise
  const purchasesPaise = -purchases.signedPaise
  const directPaise = -direct.signedPaise
  const operatingIndirectPaise = -indirect.signedPaise - debt.value.interestPaidPaise
  const revenuePaise = c.annualNetSalesPaise
  const ebitdaPaise = revenuePaise - purchasesPaise + stockChangePaise - directPaise - operatingIndirectPaise
  const receivablesPaise = ar.value.ledgerPaise
  const supplierPaise = debt.value.supplierClosingPaise
  const workingCapitalPaise = receivablesPaise + closingStockPaise - supplierPaise
  return metric(c, 'estimates', { revenuePaise, purchasesPaise, directPaise, operatingIndirectPaise,
    openingStockPaise, closingStockPaise, stockChangePaise, ebitdaPaise,
    marginPercent: percent(ebitdaPaise, revenuePaise), receivablesPaise, supplierPaise,
    workingCapitalPaise, netProfitPaise: null }, [
    ...purchases.sources, ...direct.sources, ...indirect.sources, ...ar.evidence, ...debt.evidence,
    ...c.stock.map(s => 'stock:' + s.name)
  ], 'estimate', ['stockAssumptions', 'profitUnknown', 'openingGap'])
}
