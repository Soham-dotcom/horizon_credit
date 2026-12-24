"""Run from the project root with python -B -m unittest discover -s tests/finance."""
from collections import Counter
from decimal import Decimal
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
import xml.etree.ElementTree as ET

from scripts.import_tally import SOURCE, age_band, build, generate


class ImportTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.raw = SOURCE.read_bytes()
        cls.case = build(cls.raw)

    def test_counts_and_cutoff(self):
        c = self.case
        self.assertEqual(c["period"], dict(start="2025-12-01", end="2026-11-30"))
        self.assertEqual((len(c["accounts"]), len(c["stock"]), len(c["vouchers"])), (34, 11, 761))
        self.assertEqual(c["counts"], dict(Sales=264, Purchase=96, Payment=171, Receipt=230))

    def test_section_four(self):
        self.assertEqual(self.case["invoiceExample"], dict(
            invoiceId="SGP/2512/0001", issuedOn="2025-12-06", grossPaise=46711067,
            receiptId="RC-0001", paidOn="2026-01-14", paidPaise=46711067, outstandingPaise=0))
        sale = next(i for i in self.case["invoices"] if i["invoiceId"] == "SGP/2512/0001")
        self.assertEqual(sale["netPaise"], 39585650)
        self.assertIn("SGP/2512/0001", self.case["monthlySales"][0]["invoiceIds"])
        self.assertIn("RC-0001", self.case["monthlyCash"][1]["voucherIds"])

    def test_sales_against_billed_quantities_and_rates(self):
        by_month = Counter()
        for v in ET.fromstring(self.raw).findall(".//VOUCHER[@VCHTYPE='Sales']"):
            month = v.findtext("DATE")[:6]
            for line in v.findall("ALLINVENTORYENTRIES.LIST"):
                qty = Decimal(line.findtext("BILLEDQTY").split()[0])
                rate = Decimal(line.findtext("RATE").split("/")[0])
                by_month[month[:4] + "-" + month[4:]] += qty * rate * 100
        actual = [(r["month"], r["netSalesPaise"]) for r in self.case["monthlySales"]]
        self.assertEqual(actual, sorted(by_month.items()))
        self.assertEqual(len(actual), 12)
        self.assertEqual(self.case["annualNetSalesPaise"], 6557806250)

    def test_customer_balances(self):
        c = self.case
        self.assertEqual(c["reconciliation"], dict(openingPaise=0, billedPaise=7738211375,
            collectedPaise=6680464036, ledgerPaise=1057747339, billLessUnallocatedPaise=1057747339))
        self.assertEqual(c["unallocatedReceipts"], [])
        self.assertEqual(len(c["buyers"]), 12)
        self.assertEqual(sum(bool(i["outstandingPaise"]) for i in c["invoices"]), 34)
        self.assertEqual(sum(len(i["settlements"]) for i in c["invoices"]), 230)
        self.assertEqual({k: (v["count"], v["outstandingPaise"]) for k,v in c["ageing"].items()},
            {"0-30": (21,645107534), "31-60": (8,289013093), "61-90": (2,50151180), "91+": (3,73475532)})
        self.assertEqual([age_band(d) for d in (30,31,60,61,90,91)],
                         ["0-30","31-60","31-60","61-90","61-90","91+"])

    def test_cash_debt_and_rounding(self):
        c = self.case
        self.assertEqual(c["monthlyCash"][1]["closingPaise"], 8574182)
        self.assertEqual(c["monthlyCash"][-1]["closingPaise"], 673869435)
        self.assertEqual(c["closingDebtPaise"], 148000000)
        self.assertEqual(sum(d["interestPaidPaise"] for d in c["debtEntries"]), 25242600)
        self.assertEqual(c["openingLedgerDifferencePaise"], 140000000)
        self.assertEqual(Counter(w["differencePaise"] for w in c["warnings"]), {1:14,-1:2})

    def test_reject_unrecognised_upload_before_xml_parsing(self):
        with TemporaryDirectory() as temp:
            bad = Path(temp) / "other.xml"
            bad.write_bytes(b"<different/>")
            with self.assertRaisesRegex(ValueError, "original challenge XML"):
                generate(bad)

    def test_later_receipt_excluded(self):
        root = ET.fromstring(self.raw)
        root.find(".//VOUCHER[VOUCHERNUMBER='RC-0198']/DATE").text = "20261210"
        c = build(ET.tostring(root))
        self.assertEqual(c["monthlyCash"][-1]["closingPaise"], 625979489)
        self.assertEqual(c["annualNetSalesPaise"], self.case["annualNetSalesPaise"])
        self.assertEqual(c["reconciliation"]["ledgerPaise"], 1057747339 + 47889946)

    def test_repeatable_and_failed_refresh_preserves_snapshot(self):
        with TemporaryDirectory() as temp:
            out = Path(temp) / "case.json"
            generate(SOURCE, out)
            first = out.read_bytes()
            self.assertEqual(json.loads(first), self.case)
            generate(SOURCE, out)
            self.assertEqual(out.read_bytes(), first)
            bad = Path(temp) / "bad.xml"
            bad.write_bytes(self.raw.replace(b"395856.50", b"395857.50"))
            with self.assertRaisesRegex(ValueError, "Unbalanced voucher"):
                generate(bad, out)
            self.assertEqual(out.read_bytes(), first)


if __name__ == "__main__":
    unittest.main()
