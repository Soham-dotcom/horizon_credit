import type { LoadedCase } from "@/lib/case/load";
import { collections } from "@/lib/finance";

export const COLLECTION_SORTS = ["priority", "largest", "oldest"] as const;
export type CollectionSort = (typeof COLLECTION_SORTS)[number];

type Param = string | string[] | undefined;

/** Any unknown value from the address bar falls back to the default order. */
export const readSort = (value: Param): CollectionSort =>
  COLLECTION_SORTS.find((sort) => sort === value) ?? "priority";

export function customerRows(
  { source }: LoadedCase,
  sort: CollectionSort = "priority",
) {
  return collections(source, sort).value.rows;
}
export type CustomerRow = ReturnType<typeof customerRows>[number];

const BASE = "/owner/collections";

/** The anchor returns the owner to the same customer in the list. */
export const listHref = (sort: CollectionSort, customer?: string) =>
  `${BASE}?sort=${sort}${customer ? `#${encodeURIComponent(customer)}` : ""}`;
export const customerHref = (customer: string, sort: CollectionSort) =>
  `${BASE}/${encodeURIComponent(customer)}?sort=${sort}`;
export const billHref = (invoiceId: string, sort: CollectionSort) =>
  `${BASE}/bill?${new URLSearchParams({ id: invoiceId, sort })}`;
