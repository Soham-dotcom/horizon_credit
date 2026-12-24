import unittest
import xml.etree.ElementTree as ET
from copy import deepcopy

from scripts.import_tally import SOURCE, build, money


class SettlementTests(unittest.TestCase):
    def setUp(self):
        self.root = ET.parse(SOURCE).getroot()
        self.receipt = self.root.find(".//VOUCHER[VOUCHERNUMBER='RC-0001']")

    def result(self):
        return build(ET.tostring(self.root))

    @staticmethod
    def change_payment(v, amount):
        bank, customer = v.findall("ALLLEDGERENTRIES.LIST")
        bank.find("AMOUNT").text = "-" + amount
        customer.find("AMOUNT").text = amount
        customer.find("BILLALLOCATIONS.LIST/AMOUNT").text = amount

    def test_partial(self):
        self.change_payment(self.receipt, "100000.00")
        case = self.result()
        invoice = next(i for i in case["invoices"] if i["invoiceId"] == "SGP/2512/0001")
        self.assertEqual(invoice["outstandingPaise"], 36711067)
        self.assertEqual(case["reconciliation"]["ledgerPaise"], 1057747339 + 36711067)
        self.assertIsNone(case["invoiceExample"])

    def test_two_receipts_final_date_independent_of_order(self):
        self.change_payment(self.receipt, "100000.00")
        later = deepcopy(self.receipt)
        self.change_payment(later, "367110.67")
        later.find("DATE").text = "20260201"
        later.find("VOUCHERNUMBER").text = "RC-TEST"
        self.root.insert(0, later)
        case = self.result()
        invoice = next(i for i in case["invoices"] if i["invoiceId"] == "SGP/2512/0001")
        self.assertEqual(invoice["outstandingPaise"], 0)
        self.assertEqual([r["paidOn"] for r in invoice["settlements"]], ["2026-01-14", "2026-02-01"])

    def test_one_receipt_covers_two_invoices(self):
        # Move part of the synthetic first payment onto a later payment by this buyer.
        self.change_payment(self.receipt, "367110.67")
        later = self.root.find(".//VOUCHER[VOUCHERNUMBER='RC-0198']")
        bank, customer = later.findall("ALLLEDGERENTRIES.LIST")
        bank.find("AMOUNT").text = "-578899.46"
        customer.find("AMOUNT").text = "578899.46"
        extra = deepcopy(self.receipt.find(".//BILLALLOCATIONS.LIST"))
        extra.find("AMOUNT").text = "100000.00"
        customer.append(extra)
        case = self.result()
        amounts = sorted(p["paidPaise"] for i in case["invoices"]
                         for p in i["settlements"] if p["receiptId"] == "RC-0198")
        self.assertEqual(amounts, [10000000, 47889946])
        self.assertEqual(case["reconciliation"]["ledgerPaise"], 1057747339)

    def test_wrong_buyer_reference_unapplied(self):
        self.receipt.find(".//BILLALLOCATIONS.LIST/NAME").text = "SGP/2512/0022"
        c = self.result()
        self.assertEqual(c["unallocatedReceipts"][0]["paidPaise"], 46711067)
        self.assertEqual(c["reconciliation"]["ledgerPaise"], 1057747339)
        self.assertEqual(sum(b["count"] for b in c["ageing"].values()), 35)

    def test_duplicate(self):
        self.root.append(deepcopy(self.receipt))
        with self.assertRaisesRegex(ValueError, "duplicate voucher"):
            self.result()

    def test_overpayment(self):
        self.change_payment(self.receipt, "467110.68")
        with self.assertRaisesRegex(ValueError, "Invalid settlement"):
            self.result()

    def test_product_change_requires_reconciliation(self):
        self.root.find(".//VOUCHER[VOUCHERNUMBER='SGP/2512/0001']//BILLEDQTY").text = "1 Nos"
        with self.assertRaisesRegex(ValueError, "SGP/2512/0001"):
            self.result()

    def test_invalid_money_and_dates(self):
        for value in ("NaN", "Infinity", "0.001", None, "oops", "999999999999999"):
            with self.assertRaises(ValueError):
                money(value)
        self.receipt.find("DATE").text = "20260230"
        with self.assertRaisesRegex(ValueError, "RC-0001"):
            self.result()
