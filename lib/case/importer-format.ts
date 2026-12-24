import { z } from "zod";
import {
  IsoDateSchema,
  MonthKeySchema,
  NonNegativePaiseSchema,
  PositivePaiseSchema,
  Sha256HexSchema,
  SignedPaiseSchema,
} from "@/lib/contracts";

/** SHA-256 of the supplied Tally export, as documented in provided/README.md. */
export const SUPPLIED_XML_SHA256 =
  "7c9022f2cf98cddb76e69f9ce67c0d4ad95668c64fd0a910d7f0d9c39c2f2430";

const SettlementSchema = z.object({
  receiptId: z.string().min(1),
  buyer: z.string().min(1),
  paidOn: IsoDateSchema,
  paidPaise: PositivePaiseSchema,
  billRef: z.string().min(1).nullable(),
});

/**
 * Shape written by scripts/import_tally.py ("finance-2"). Private to the server.
 * Kept assignable to the `Snapshot` type that lib/finance calculates from.
 */
export const ImporterCaseSchema = z.object({
  version: z.literal("finance-2"),
  sourceSha256: Sha256HexSchema.refine((hash) => hash === SUPPLIED_XML_SHA256, {
    message: "Snapshot was not generated from the supplied Tally export",
  }),
  company: z.string().min(1),
  period: z.object({ start: IsoDateSchema, end: IsoDateSchema }),
  accounts: z.record(
    z.string().min(1),
    z.object({ group: z.string().min(1), openingPaise: SignedPaiseSchema }),
  ),
  stock: z.array(
    z.object({
      name: z.string().min(1),
      openingPaise: SignedPaiseSchema,
      closingPaise: SignedPaiseSchema,
    }),
  ),
  vouchers: z.record(
    z.string().min(1),
    z.object({
      type: z.enum(["Sales", "Purchase", "Receipt", "Payment"]),
      date: IsoDateSchema,
      postings: z
        .array(
          z.object({ ledger: z.string().min(1), signedPaise: SignedPaiseSchema }),
        )
        .min(1),
    }),
  ),
  counts: z.object({
    Sales: z.number().int(),
    Purchase: z.number().int(),
    Receipt: z.number().int(),
    Payment: z.number().int(),
  }),
  buyers: z.array(
    z.object({
      name: z.string().min(1),
      openingPaise: SignedPaiseSchema,
      outstandingPaise: SignedPaiseSchema,
    }),
  ),
  invoices: z.array(
    z.object({
      invoiceId: z.string().min(1),
      issuedOn: IsoDateSchema,
      buyer: z.string().min(1),
      billRef: z.string().min(1),
      netPaise: PositivePaiseSchema,
      grossPaise: PositivePaiseSchema,
      outstandingPaise: NonNegativePaiseSchema,
      settlements: z.array(SettlementSchema),
      items: z.array(
        z.object({
          product: z.string().min(1),
          units: z.number().int().positive(),
          ratePaise: PositivePaiseSchema,
          netPaise: PositivePaiseSchema,
        }),
      ),
    }),
  ),
  unallocatedReceipts: z.array(SettlementSchema),
  monthlySales: z.array(
    z.object({
      month: MonthKeySchema,
      netSalesPaise: NonNegativePaiseSchema,
      invoiceIds: z.array(z.string().min(1)),
    }),
  ),
  monthlyCash: z.array(
    z.object({
      month: MonthKeySchema,
      inflowPaise: NonNegativePaiseSchema,
      outflowPaise: NonNegativePaiseSchema,
      closingPaise: SignedPaiseSchema,
    }),
  ),
  debtEntries: z.array(
    z.object({
      date: IsoDateSchema,
      voucherId: z.string().min(1),
      principalPaidPaise: NonNegativePaiseSchema,
      interestPaidPaise: NonNegativePaiseSchema,
    }),
  ),
  closingDebtPaise: SignedPaiseSchema,
  annualNetSalesPaise: NonNegativePaiseSchema,
  openingLedgerDifferencePaise: SignedPaiseSchema,
  reconciliation: z.object({
    openingPaise: SignedPaiseSchema,
    billedPaise: NonNegativePaiseSchema,
    collectedPaise: NonNegativePaiseSchema,
    ledgerPaise: SignedPaiseSchema,
  }),
  warnings: z.array(
    z.object({
      code: z.string().min(1),
      voucherId: z.string().min(1),
      differencePaise: SignedPaiseSchema.optional(),
    }),
  ),
});
export type ImporterCase = z.infer<typeof ImporterCaseSchema>;
