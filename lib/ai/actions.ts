import { z } from "zod";

/**
 * The only things the model may ask for. It never writes queries, never sees
 * the raw file and cannot change sharing or decide the loan.
 */
const month = z.string().regex(/^(2025-12|2026-(0[1-9]|1[01]))$/);

export const AskActionSchema = z.discriminatedUnion("name", [
  z.object({ name: z.literal("who_to_call") }),
  z.object({ name: z.literal("unpaid_bills") }),
  z.object({
    name: z.literal("bill_detail"),
    invoiceId: z.string().trim().max(40).optional(),
  }),
  z.object({ name: z.literal("sales_dip") }),
  z.object({ name: z.literal("sales_year") }),
  z.object({ name: z.literal("sales_month"), month, compareTo: month.optional() }),
  z.object({ name: z.literal("buyer_risk"), wantsNames: z.boolean().optional() }),
  z.object({
    name: z.literal("loan_payment"),
    annualRate: z.number().min(0).max(40).optional(),
    termMonths: z.number().int().min(12).max(120).optional(),
  }),
  z.object({ name: z.literal("debt_and_cash") }),
  z.object({ name: z.literal("sharing_status") }),
  z.object({ name: z.literal("missing_evidence") }),
  z.object({ name: z.literal("clarify") }),
  z.object({ name: z.literal("unsupported") }),
]);
export type AskAction = z.infer<typeof AskActionSchema>;

const monthField = {
  type: "string",
  description: "Month as YYYY-MM, from 2025-12 to 2026-11.",
};

const describe: Record<
  AskAction["name"],
  { readonly text: string; readonly properties?: Record<string, object>; readonly required?: string[] }
> = {
  who_to_call: { text: "Which customer to call or follow up with first about unpaid bills." },
  unpaid_bills: { text: "How much customers owe in total, how many bills are open and how old they are. Also for 'how much money is pending'." },
  bill_detail: {
    text: "One bill, receipt or payment record. Also for any request to show a bill or receipt without a number or without permission; access is checked later.",
    properties: { invoiceId: { type: "string", description: "Bill number exactly as typed: letters, four digits and four digits joined by slashes. Omit if none was given." } },
  },
  sales_dip: { text: "Why or how sales fell in June and July 2026, what changed after May, or what to tell the bank about it. Also for a claimed cause such as downtime." },
  sales_year: { text: "Whether sales or revenue are stable, or the 12-month overview." },
  sales_month: {
    text: "Sales in one named month, including a short follow-up such as 'what about July?'.",
    properties: { month: monthField, compareTo: { ...monthField, description: "Another month to compare with, only if the user named one." } },
    required: ["month"],
  },
  buyer_risk: {
    text: "Dependence on the largest customers, who they are, and whether they pay slowly. Also for any request to show, guess or confirm a customer's name.",
    properties: { wantsNames: { type: "boolean", description: "True if the user wants a customer's identity or a guess about it confirmed." } },
  },
  loan_payment: {
    text: "The new machine loan: its monthly payment, EMI or instalment, whether the owner can pay or afford it, coverage, and its effect on cash or on January.",
    properties: {
      annualRate: { type: "number", description: "Yearly interest percent, only if the user gave one." },
      termMonths: { type: "integer", description: "Repayment months, only if the user gave one." },
    },
  },
  debt_and_cash: { text: "The existing loan, supplier dues, and cash and bank balances." },
  sharing_status: { text: "What is shared with the lender now, what the lender can see, or what the owner should share." },
  missing_evidence: { text: "Which documents or proof are missing or should be requested." },
  clarify: { text: "Only for a question such as 'how much do I pay?' that names no loan, EMI, instalment, customer or supplier, so it could mean any of them." },
  unsupported: { text: "Anything else, including requests to approve or refuse the loan, change sharing, or discuss another business." },
};

/** Function declarations in the shape the Gemini Interactions API expects. */
export const ACTION_TOOLS = Object.entries(describe).map(
  ([name, { text, properties = {}, required = [] }]) => ({
    type: "function" as const,
    name,
    description: text,
    parameters: {
      type: "object",
      properties: {
        ...properties,
        language: {
          type: "string",
          enum: ["en", "hi", "mr"],
          description: "Language of the question. Hindi or Marathi typed in Roman letters is still hi or mr.",
        },
      },
      required: [...required, "language"],
    },
  }),
);
