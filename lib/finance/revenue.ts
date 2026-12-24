import { metric, percent, sum } from './source'
import type { Snapshot } from './source'

type Contribution = { name: string; netPaise: number; units: number; invoiceId: string }

function group(lines: Contribution[]) {
  const groups = new Map<string, { netPaise: number; units: number; invoiceIds: Set<string> }>()
  for (const line of lines) {
    const row = groups.get(line.name) ?? { netPaise: 0, units: 0, invoiceIds: new Set<string>() }
    row.netPaise += line.netPaise
    row.units += line.units
    row.invoiceIds.add(line.invoiceId)
    groups.set(line.name, row)
  }
  return groups
}

export function revenue(c: Snapshot) {
  const months = c.monthlySales.map(({ month, netSalesPaise }, i) => {
    const previous = c.monthlySales[i - 1]?.netSalesPaise
    const changePaise = previous === undefined ? null : netSalesPaise - previous
    return { month, netSalesPaise, changePaise,
      changePercent: previous === undefined || changePaise === null ? null : percent(changePaise, previous) }
  })
  const total = sum(months, m => m.netSalesPaise)
  if (total !== c.annualNetSalesPaise) throw new Error('Sales mismatch')
  return metric(c, 'revenue', { annualNetSalesPaise: total, months,
    averageMonthlyPaise: Math.round(total / months.length),
    lowest: months.reduce((a,b) => a.netSalesPaise <= b.netSalesPaise ? a : b),
    highest: months.reduce((a,b) => a.netSalesPaise >= b.netSalesPaise ? a : b) },
    c.invoices.map(i => i.invoiceId))
}

export function salesChange(c: Snapshot, from: string, to: string,
  detail: 'summary' | 'buyer' | 'product' = 'summary') {
  function period(month: string) {
    const monthRow = c.monthlySales.find(m => m.month === month)
    if (!monthRow) throw new RangeError('Month outside reporting period')
    const invoices = c.invoices.filter(i => i.issuedOn.slice(0, 7) === month)
    const lines = invoices.flatMap(i => i.items.map(item => ({
      name: detail === 'buyer' ? i.buyer : item.product, invoiceId: i.invoiceId,
      netPaise: item.netPaise, units: item.units })))
    if (sum(lines, l => l.netPaise) !== monthRow.netSalesPaise) throw new Error('Product total mismatch')
    return { ...monthRow, lines, units: sum(lines, l => l.units) }
  }
  const a = period(from), b = period(to)
  const changePaise = b.netSalesPaise - a.netSalesPaise
  const before = group(a.lines), after = group(b.lines)
  const names = detail === 'summary' ? [] : [...new Set([...before.keys(), ...after.keys()])]
  const contributions = names.map(name => {
    const first = before.get(name), last = after.get(name)
    const delta = (last?.netPaise ?? 0) - (first?.netPaise ?? 0)
    return { name, fromPaise: first?.netPaise ?? 0, toPaise: last?.netPaise ?? 0,
      changePaise: delta, contributionPercent: percent(delta, changePaise),
      changeUnits: (last?.units ?? 0) - (first?.units ?? 0),
      invoiceIds: [...new Set([...(first?.invoiceIds ?? []), ...(last?.invoiceIds ?? [])])] }
  }).sort((x,y) => Math.abs(y.changePaise) - Math.abs(x.changePaise))
  return metric(c, 'salesChange', { from, to, fromPaise: a.netSalesPaise, toPaise: b.netSalesPaise,
    changePaise, changePercent: percent(changePaise, a.netSalesPaise), detail, contributions,
    ...(detail === 'summary' ? {} : { fromUnits: a.units, toUnits: b.units }) },
    [...a.invoiceIds, ...b.invoiceIds], 'calculated', ['causeUnknown'])
}

export function salesDip(c: Snapshot, detail: 'summary' | 'buyer' | 'product' = 'summary') {
  return { june: salesChange(c, '2026-05', '2026-06', detail),
    julyVsMay: salesChange(c, '2026-05', '2026-07', detail),
    julyVsJune: salesChange(c, '2026-06', '2026-07', detail),
    august: salesChange(c, '2026-07', '2026-08', detail) }
}
