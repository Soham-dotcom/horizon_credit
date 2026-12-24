import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { toCaseSnapshot } from "@/lib/case/adapter";
import { type ImporterCase } from "@/lib/case/importer-format";
import { type LoadedCase, loadCase } from "@/lib/case/load";
import { InvoiceSettlementSummarySchema } from "@/lib/contracts";

// Needs data/generated/case.json. Run: python -B scripts/import_tally.py
describe("M1.6 private case snapshot", () => {
  let loaded: LoadedCase;
  let dir: string;

  beforeAll(async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    dir = await mkdtemp(path.join(tmpdir(), "horizon-case-"));
    loaded = await loadCase();
  });
  afterAll(async () => {
    vi.restoreAllMocks();
    await rm(dir, { recursive: true });
  });

  async function loadModified(change: (c: ImporterCase) => void) {
    const copy = structuredClone(loaded.source);
    change(copy);
    const file = path.join(dir, "case.json");
    await writeFile(file, JSON.stringify(copy));
    return loadCase(file);
  }

  it("matches the reference totals calculated independently from the XML", () => {
    const { snapshot } = loaded;
    expect(snapshot.recordCounts).toEqual({
      ledgers: 34, stockItems: 11, vouchers: 761, salesVouchers: 264,
      purchaseVouchers: 96, receiptVouchers: 230, paymentVouchers: 171,
    });
    const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
    expect(sum(snapshot.invoices.map((i) => i.netSalesPaise))).toBe(6557806250);
    expect(sum(snapshot.invoices.map((i) => i.outstandingPaise))).toBe(1057747339);
    expect(sum(snapshot.customers.map((c) => c.outstandingPaise))).toBe(1057747339);
    expect(snapshot.invoices.filter((i) => i.outstandingPaise > 0)).toHaveLength(34);
    expect(snapshot.monthlyCash.at(-1)?.closingCashPaise).toBe(673869435);
    expect(snapshot.monthlyCash.find((m) => m.month === "2026-01")).toMatchObject({
      closingCashPaise: 8574182,
      lowestDailyCashPaise: -135543316,
      lowestDailyCashDate: "2026-01-20",
    });
    expect(snapshot.debt).toEqual({
      openingPrincipalPaise: 280000000, principalPaidPaise: 132000000,
      closingPrincipalPaise: 148000000, interestPaidPaise: 25242600,
      supplierPayablesPaise: 351202928,
    });
    expect(
      snapshot.warnings.filter((w) => w.code === "ONE_PAISA_ROUNDING"),
    ).toHaveLength(16);
    expect(snapshot.reportingPeriod.lastTransactionDate).toBe("2026-11-29");
  });

  it("traces SGP/2512/0001 to RC-0001 with its one-paisa warning", () => {
    const invoice = loaded.snapshot.invoices.find(
      (i) => i.invoiceId === "SGP/2512/0001",
    );
    expect(invoice).toMatchObject({
      issuedOn: "2025-12-06", netSalesPaise: 39585650, taxPaise: 7125418,
      grossPaise: 46711067, outstandingPaise: 0, status: "paid",
      settledOn: "2026-01-14", settlementDays: 39,
      allocations: [{ receiptId: "RC-0001", amountPaise: 46711067 }],
      warnings: [{ code: "ONE_PAISA_ROUNDING", deltaPaise: 1 }],
    });
  });

  it("agrees with the shared first-handoff example", async () => {
    const raw = JSON.parse(await readFile("data/generated/case.json", "utf8"));
    expect(InvoiceSettlementSummarySchema.parse(raw.invoiceExample)).toEqual({
      invoiceId: "SGP/2512/0001", issuedOn: "2025-12-06", grossPaise: 46711067,
      receiptId: "RC-0001", paidOn: "2026-01-14", paidPaise: 46711067,
      outstandingPaise: 0,
    });
  });

  it("reports a missing file separately from a broken one", async () => {
    await expect(loadCase(path.join(dir, "absent.json"))).rejects.toMatchObject({
      code: "DATA_UNAVAILABLE", reason: "missing",
    });
    const broken = path.join(dir, "broken.json");
    await writeFile(broken, "{");
    await expect(loadCase(broken)).rejects.toMatchObject({ reason: "invalid" });
  });

  it.each<[string, (c: ImporterCase) => void]>([
    ["another source file", (c) => { Object.assign(c, { sourceSha256: "a".repeat(64) }); }],
    ["a changed receipt amount", (c) => { c.invoices[0]!.settlements[0]!.paidPaise -= 1; }],
    ["a receipt moved to another date", (c) => { c.invoices[0]!.settlements[0]!.paidOn = "2026-01-15"; }],
    ["a changed ledger posting", (c) => { c.vouchers["RC-0001"]!.postings[1]!.signedPaise += 5; }],
    ["a customer posting 1 paisa off its bill", (c) => {
      const posting = c.vouchers["SGP/2512/0001"]!.postings.find((p) => p.ledger.startsWith("Ashoka"))!;
      posting.signedPaise -= 1;
    }],
    ["a removed invoice", (c) => { c.invoices.pop(); }],
    ["a changed monthly total", (c) => { c.monthlySales[0]!.netSalesPaise += 1; }],
    ["a fractional amount", (c) => { c.invoices[0]!.grossPaise += 0.5; }],
  ])("rejects %s without leaking details", async (_name, change) => {
    await expect(loadModified(change)).rejects.toMatchObject({
      reason: "invalid",
      message: "The financial snapshot is invalid.",
    });
  });

  it("does not change the importer data it converts", () => {
    const before = JSON.stringify(loaded.source);
    toCaseSnapshot(loaded.source);
    expect(JSON.stringify(loaded.source)).toBe(before);
  });
});
