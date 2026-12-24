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
 * Active navigation items for currently mounted foundation routes (`/` and `/owner`).
 */
export const FOUNDATION_NAV_ITEMS: readonly AppNavItem[] = [
  {
    id: "workspace",
    href: APP_ROUTES.workspace,
    labelKey: "workspace",
    exact: true,
  },
  {
    id: "owner-home",
    href: APP_ROUTES.owner.home,
    labelKey: "ownerHome",
  },
] as const;

/**
 * Phone-first primary navigation structure for the owner journey (M2–M3).
 */
export const PLANNED_OWNER_PRIMARY_NAV: readonly AppNavItem[] = [
  {
    id: "owner-home",
    href: APP_ROUTES.owner.home,
    labelKey: "home",
    exact: true,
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

/** Owner screens that exist today. Add the loan screen here once it is built. */
export const OWNER_NAV_ITEMS: readonly AppNavItem[] =
  PLANNED_OWNER_PRIMARY_NAV.filter((item) => item.id !== "owner-loan");

export function isNavItemActive(
  pathname: string,
  item: Pick<AppNavItem, "href" | "exact">,
): boolean {
  if (item.exact || item.href === "/") {
    return pathname === item.href;
  }
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}
