import { z } from "zod";
import { VoucherTypeSchema } from "./evidence";
import {
  IdentifierSchema,
  IsoDateSchema,
  RecordReliabilitySchema,
  SignedPaiseSchema,
} from "./primitives";

export const LEDGER_ROLES = [
  "customer",
  "supplier",
  "sales",
  "purchase",
  "tax",
  "cash",
  "bank",
  "loan",
  "interest",
  "capital",
  "expense",
  "inventory",
  "other",
] as const;

export const LedgerRoleSchema = z.enum(LEDGER_ROLES);
export type LedgerRole = z.infer<typeof LedgerRoleSchema>;

export const LedgerAccountSchema = z.object({
  accountId: IdentifierSchema.optional(),
  name: z.string().min(1),
  parentGroup: z.string().min(1),
  role: LedgerRoleSchema.optional(),
  openingBalancePaise: SignedPaiseSchema,
  closingBalancePaise: SignedPaiseSchema.optional(),
});
export type LedgerAccount = z.infer<typeof LedgerAccountSchema>;

export const BILL_ALLOCATION_TYPES = [
  "New Ref",
  "Agst Ref",
  "Advance",
  "On Account",
  "Other",
] as const;

export const BillAllocationTypeSchema = z.enum(BILL_ALLOCATION_TYPES);
export type BillAllocationType = z.infer<typeof BillAllocationTypeSchema>;

export const BillAllocationPostingSchema = z.object({
  billRef: IdentifierSchema,
  billType: BillAllocationTypeSchema.optional(),
  amountPaise: SignedPaiseSchema,
});
export type BillAllocationPosting = z.infer<typeof BillAllocationPostingSchema>;

export const POSTING_SOURCES = [
  "voucher_ledger",
  "all_ledger",
  "inventory_allocation",
] as const;

export const PostingSourceSchema = z.enum(POSTING_SOURCES);
export type PostingSource = z.infer<typeof PostingSourceSchema>;

export const SignedPostingSchema = z.object({
  ledgerName: z.string().min(1),
  amountPaise: SignedPaiseSchema,
  source: PostingSourceSchema.optional(),
  billAllocations: z.array(BillAllocationPostingSchema).default([]),
});
export type SignedPosting = z.infer<typeof SignedPostingSchema>;

export const VoucherRecordSchema = z
  .object({
    voucherId: IdentifierSchema,
    voucherNumber: z.string().min(1).optional(),
    voucherType: VoucherTypeSchema,
    date: IsoDateSchema,
    partyLedgerName: z.string().min(1).nullable().optional(),
    postings: z
      .array(SignedPostingSchema)
      .min(1, { message: "Voucher must contain at least one posting" }),
    imbalancePaise: SignedPaiseSchema.default(0),
    reliability: RecordReliabilitySchema.default("verified"),
  })
  .superRefine((voucher, ctx) => {
    const postingSum = voucher.postings.reduce(
      (sum, posting) => sum + posting.amountPaise,
      0,
    );
    if (postingSum !== voucher.imbalancePaise) {
      ctx.addIssue({
        code: "custom",
        path: ["imbalancePaise"],
        message: `Voucher posting sum (${postingSum}) must match recorded imbalancePaise (${voucher.imbalancePaise})`,
      });
    }
    if (
      Math.abs(voucher.imbalancePaise) > 1 &&
      voucher.reliability !== "unreliable"
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["reliability"],
        message:
          "Voucher imbalance greater than 1 paisa cannot be marked verified; reject or flag reliability as 'unreliable'",
      });
    }
  });
export type VoucherRecord = z.infer<typeof VoucherRecordSchema>;

export const StockItemSchema = z.object({
  itemId: IdentifierSchema.optional(),
  name: z.string().min(1),
  unit: z.string().min(1).optional(),
  openingQuantity: z.number().finite().optional(),
  openingValuePaise: SignedPaiseSchema.optional(),
  closingQuantity: z.number().finite().optional(),
  closingValuePaise: SignedPaiseSchema.optional(),
});
export type StockItem = z.infer<typeof StockItemSchema>;
