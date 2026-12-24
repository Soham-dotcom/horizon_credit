export type CommonNavLabelKey =
  | "workspace"
  | "ownerHome"
  | "home"
  | "collections"
  | "sales"
  | "loan"
  | "application"
  | "share";

export interface AppNavItem {
  readonly id: string;
  readonly href: string;
  readonly labelKey: CommonNavLabelKey;
  readonly exact?: boolean;
  /** Shown in the wide-screen menu only. On a phone these open from Home. */
  readonly wideOnly?: boolean;
}

/**
 * Agreed route map aligned with PROJECT-PLAN.md §4–§5 and WORK-SPLIT.md §3.
 * Note: `/review` is owned by Kartik (`app/review/`) and kept here purely
 * for routing compatibility without creating lender pages in Soham's modules.
 */
export const APP_ROUTES = {
  workspace: "/",
  owner: {
    home: "/owner",
    collections: "/owner/collections",
    sales: "/owner/sales",
    loan: "/owner/loan",
    application: "/owner/application",
    share: "/owner/share",
  },
  lender: {
    review: "/review",
  },
} as const;

/**
 * Four items on a phone, as planned. A wide screen also has room for
 * Collections and Sales.
 */
export const OWNER_NAV_ITEMS: readonly AppNavItem[] = [
  {
    id: "owner-home",
    href: APP_ROUTES.owner.home,
    labelKey: "home",
    exact: true,
  },
  {
    id: "owner-collections",
    href: APP_ROUTES.owner.collections,
    labelKey: "collections",
    wideOnly: true,
  },
  {
    id: "owner-sales",
    href: APP_ROUTES.owner.sales,
    labelKey: "sales",
    wideOnly: true,
  },
  {
    id: "owner-loan",
    href: APP_ROUTES.owner.loan,
    labelKey: "loan",
  },
  {
    id: "owner-application",
    href: APP_ROUTES.owner.application,
    labelKey: "application",
  },
  {
    id: "owner-share",
    href: APP_ROUTES.owner.share,
    labelKey: "share",
  },
] as const;

export function isNavItemActive(
  pathname: string,
  item: Pick<AppNavItem, "href" | "exact">,
): boolean {
  if (item.exact || item.href === "/") {
    return pathname === item.href;
  }
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}
