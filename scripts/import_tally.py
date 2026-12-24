"""Generate the private Horizon case from the supplied single-company export."""
from collections import Counter, defaultdict
from datetime import date
from decimal import Decimal, InvalidOperation
from hashlib import sha256
import json
from pathlib import Path
from tempfile import NamedTemporaryFile
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "provided/shree_ganesh_polymers_tally.xml"
OUTPUT = ROOT / "data/generated/case.json"
START, END = "2025-12-01", "2026-11-30"
EXAMPLE = "SGP/2512/0001"


def money(value):
    try:
        amount = Decimal(value) * 100
    except (InvalidOperation, TypeError) as exc:
        raise ValueError(f"Invalid money: {value}") from exc
    if (not amount.is_finite() or amount != amount.to_integral_value()
            or abs(amount) > 2**53 - 1):
        raise ValueError(f"Invalid paise precision: {value}")
    return int(amount)


def sale_items(voucher, net, ref):
    """Inventory describes the same sale as its accounting allocations."""
    items = []
    for line in voucher.findall("ALLINVENTORYENTRIES.LIST"):
        name = line.findtext("STOCKITEMNAME")
        qty, unit = line.findtext("BILLEDQTY", "").split()
        rate, rate_unit = line.findtext("RATE", "").split("/")
        price = money(rate)
        amount = money(line.findtext("AMOUNT"))
        if (not name or unit != "Nos" or unit != rate_unit or int(qty) <= 0
                or int(qty) * price != amount or price <= 0):
            raise ValueError(f"Invalid quantity, rate or product in {ref}")
        items.append(dict(product=name, units=int(qty), ratePaise=price, netPaise=amount))
    if sum(i["netPaise"] for i in items) != net:
        raise ValueError(f"Inventory and sales postings disagree in {ref}")
    return items


def age_band(days):
    return ("0-30", "31-60", "61-90", "91+")[sum(days > n for n in (30, 60, 90))]


def build(raw):
    root = ET.fromstring(raw)
    accounts = {}
    for node in root.findall(".//LEDGER"):
        name = node.get("NAME")
        if not name or name in accounts:
            raise ValueError(f"Missing or duplicate ledger: {name}")
        accounts[name] = dict(group=node.findtext("PARENT"),
                              openingPaise=money(node.findtext("OPENINGBALANCE")))
    stock = [dict(name=s.get("NAME"), openingPaise=money(s.findtext("OPENINGVALUE")),
                  closingPaise=money(s.findtext("CLOSINGVALUE")))
             for s in root.findall(".//STOCKITEM")]
    # Tally signs: debit is negative. Reverse asset signs only for display totals.
    def opening(*groups):
        return sum(a["openingPaise"] for a in accounts.values() if a["group"] in groups)

    customers = {k: -a["openingPaise"] for k, a in accounts.items()
                 if a["group"] == "Sundry Debtors"}
    opening_by_buyer = customers.copy()
    opening_ar = sum(customers.values())
    cash = -opening("Bank Accounts", "Cash-in-Hand")
    debt = opening("Secured Loans")
    sales, cash_moves, loans = {}, {}, []
    invoices, receipts, vouchers = {}, [], {}
    warnings = []
    billed = collected = 0
    for v in root.findall(".//VOUCHER"):
        ref, kind = v.findtext("VOUCHERNUMBER"), v.get("VCHTYPE")
        try:
            day = date.fromisoformat(v.findtext("DATE") or "").isoformat()
        except ValueError as exc:
            raise ValueError(f"Invalid date in {ref}") from exc
        if day > END:
            continue
        if day < START or not ref or ref in vouchers or kind not in (
                "Sales", "Receipt", "Purchase", "Payment"):
            raise ValueError(f"Unexpected or duplicate voucher: {ref} {day} {kind}")
        month = day[:7]
        lines = v.findall("LEDGERENTRIES.LIST") + v.findall("ALLLEDGERENTRIES.LIST")
        if kind == "Sales":
            lines += v.findall("ALLINVENTORYENTRIES.LIST/ACCOUNTINGALLOCATIONS.LIST")
        if not lines:
            raise ValueError(f"No postings: {ref}")
        postings = []
        net = movement = interest = principal = 0
        party_lines = []
        for line in lines:
            name = line.findtext("LEDGERNAME")
            if name not in accounts:
                raise ValueError(f"Unknown ledger {name} in {ref}")
            try:
                amount = money(line.findtext("AMOUNT"))
            except ValueError as exc:
                raise ValueError(f"Invalid posting in {ref}: {exc}") from exc
            group = accounts[name]["group"]
            postings.append(dict(ledger=name, signedPaise=amount))
            if group == "Sales Accounts":
                net += amount
            elif group == "Sundry Debtors":
                customers[name] -= amount
                party_lines.append((name, amount, line))
            elif group in ("Bank Accounts", "Cash-in-Hand"):
                movement -= amount
            elif group == "Secured Loans":
                principal -= amount
            elif name == "Interest on Term Loan":
                interest -= amount

        delta = sum(p["signedPaise"] for p in postings)
        if abs(delta) > 1:
            raise ValueError(f"Unbalanced voucher {ref}: {delta} paise")
        if delta:
            warnings.append(dict(code="rounding", voucherId=ref, differencePaise=delta))
        vouchers[ref] = dict(date=day, type=kind, postings=postings)
        if principal or interest:
            loans.append(dict(voucherId=ref, date=day, principalPaidPaise=principal,
                              interestPaidPaise=interest))
        row = cash_moves.setdefault(month, dict(month=month, inflowPaise=0,
                                               outflowPaise=0, voucherIds=[]))
        if movement:
            row["inflowPaise"] += max(0, movement)
            row["outflowPaise"] += max(0, -movement)
            row["voucherIds"].append(ref)

        if kind not in ("Sales", "Receipt"):
            if party_lines or net:
                raise ValueError(f"Unsupported customer posting: {ref}")
            continue
        if len(party_lines) != 1 or party_lines[0][0] != v.findtext("PARTYLEDGERNAME"):
            raise ValueError(f"Invalid customer: {ref}")
        buyer, amount, line = party_lines[0]
        bills = line.findall("BILLALLOCATIONS.LIST")
        if kind == "Sales":
            if len(bills) != 1 or bills[0].findtext("BILLTYPE") != "New Ref" or net <= 0:
                raise ValueError(f"Invalid sale: {ref}")
            bill = bills[0].findtext("NAME")
            if (not bill or (buyer, bill) in invoices or amount >= 0
                    or money(bills[0].findtext("AMOUNT")) != amount):
                raise ValueError(f"Invalid or duplicate bill: {ref}")
            invoices[buyer, bill] = dict(invoiceId=ref, buyer=buyer, billRef=bill,
                                         issuedOn=day, grossPaise=-amount, netPaise=net,
                                         items=sale_items(v, net, ref),
                                         outstandingPaise=-amount, settlements=[])
            billed -= amount
            row = sales.setdefault(month, dict(month=month, netSalesPaise=0, invoiceIds=[]))
            row["netSalesPaise"] += net
            row["invoiceIds"].append(ref)
        else:
            if amount <= 0 or movement != amount:
                raise ValueError(f"Receipt and cash disagree in {ref}")
            collected += amount
            remaining = amount
            for b in bills:
                paid = money(b.findtext("AMOUNT"))
                if paid <= 0 or b.findtext("BILLTYPE") != "Agst Ref":
                    raise ValueError(f"Invalid allocation: {ref}")
                receipts.append(dict(receiptId=ref, buyer=buyer, paidOn=day,
                                     paidPaise=paid, billRef=b.findtext("NAME")))
                remaining -= paid
            if remaining < 0:
                raise ValueError(f"Excess allocations: {ref}")
            if remaining:
                receipts.append(dict(receiptId=ref, buyer=buyer, paidOn=day,
                                     paidPaise=remaining, billRef=None))

    # Resolve by party and bill after reading all vouchers, independent of XML order.
    unallocated = []
    balances = Counter(opening_by_buyer)
    for payment in sorted(receipts, key=lambda p: p["paidOn"]):
        name = payment["buyer"]
        inv = invoices.get((name, payment["billRef"]))
        if inv is None:
            unallocated.append(payment)
            balances[name] -= payment["paidPaise"]
            warnings.append(dict(code="unmatched", voucherId=payment["receiptId"]))
            continue
        inv["outstandingPaise"] -= payment["paidPaise"]
        if payment["paidOn"] < inv["issuedOn"] or inv["outstandingPaise"] < 0:
            raise ValueError(f"Invalid settlement: {payment['receiptId']}")
        inv["settlements"].append(payment)

    ageing = defaultdict(lambda: dict(count=0, outstandingPaise=0))
    for inv in invoices.values():
        outstanding = inv["outstandingPaise"]
        balances[inv["buyer"]] += outstanding
        if outstanding:
            days = (date.fromisoformat(END) - date.fromisoformat(inv["issuedOn"])).days
            band = ageing[age_band(days)]
            band["count"] += 1
            band["outstandingPaise"] += outstanding
    if any(balances[k] != v for k, v in customers.items()):
        raise ValueError("Open bills less unapplied receipts disagree with customer ledgers")
    for month in sorted(cash_moves):
        row = cash_moves[month]
        cash += row["inflowPaise"] - row["outflowPaise"]
        row["closingPaise"] = cash

    if len(sales) != 12 or set(sales) != set(cash_moves):
        raise ValueError("Incomplete monthly coverage for the supplied case")
    # A one-receipt preview cannot represent a split payment. Keep every settlement.
    example = next((i for i in invoices.values() if i["invoiceId"] == EXAMPLE), None)
    sample = None
    if example and len(example["settlements"]) == 1 and not example["outstandingPaise"]:
        sample = {k: example[k] for k in ("invoiceId", "issuedOn", "grossPaise", "outstandingPaise")}
        sample.update({k: example["settlements"][0][k] for k in ("receiptId", "paidOn", "paidPaise")})
    return dict(version="finance-2", sourceSha256=sha256(raw).hexdigest(),
                company=root.findtext(".//SVCURRENTCOMPANY"), unit="INR paise",
                period=dict(start=START, end=END), accounts=accounts, stock=stock,
                vouchers=vouchers, counts=dict(Counter(v["type"] for v in vouchers.values())),
                invoiceExample=sample, monthlySales=[sales[m] for m in sorted(sales)],
                annualNetSalesPaise=sum(r["netSalesPaise"] for r in sales.values()),
                buyers=[dict(name=k, openingPaise=opening_by_buyer[k], outstandingPaise=v)
                        for k, v in customers.items()],
                invoices=list(invoices.values()), unallocatedReceipts=unallocated,
                reconciliation=dict(openingPaise=opening_ar, billedPaise=billed,
                                    collectedPaise=collected, ledgerPaise=sum(customers.values()),
                                    billLessUnallocatedPaise=sum(balances.values())),
                ageing=dict(ageing), monthlyCash=[cash_moves[m] for m in sorted(cash_moves)],
                debtEntries=loans, closingDebtPaise=debt-sum(l["principalPaidPaise"] for l in loans),
                openingLedgerDifferencePaise=sum(a["openingPaise"] for a in accounts.values()),
                warnings=warnings)


def validate_supplied(raw):
    """Accept only the challenge XML documented in provided/README.md."""
    if sha256(raw).hexdigest() != "7c9022f2cf98cddb76e69f9ce67c0d4ad95668c64fd0a910d7f0d9c39c2f2430":
        raise ValueError("Expected the original challenge XML. Existing snapshot unchanged.")


def generate(source=SOURCE, output=OUTPUT):
    raw = source.read_bytes()
    if output.resolve() == OUTPUT.resolve():
        validate_supplied(raw)
    case = build(raw)
    output.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(dir=output.parent, delete=False) as tmp:
        path = Path(tmp.name)
    try:
        path.write_bytes((json.dumps(case, indent=2, ensure_ascii=False) + "\n").encode())
        path.replace(output)
    finally:
        path.unlink(missing_ok=True)
    return case


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, default=SOURCE, help="Local copy of the original case XML")
    result = generate(parser.parse_args().source)
    print(OUTPUT)
    print(result["invoiceExample"])
    print(result["reconciliation"])
    for month in result["monthlySales"]:
        print(month["month"], month["netSalesPaise"], "paise excluding GST")
    print(len(result["warnings"]), "warnings")
