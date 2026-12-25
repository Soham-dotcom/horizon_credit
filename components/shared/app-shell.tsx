"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { BrandMark, Icon, type IconName } from "./icon";
import { LanguageSwitcher } from "./language-switcher";
import { type AppNavItem, type CommonNavLabelKey, isNavItemActive } from "./navigation";

export interface AppShellProps {
  /** With items, a phone gets a bottom menu and a wide screen a side menu. */
  readonly navItems?: readonly AppNavItem[];
  readonly roleBadge?: string;
  readonly maxWidth?: "narrow" | "wide";
  /** Sits above the bottom menu, for example the Ask Horizon button. */
  readonly floating?: ReactNode;
  /** The alerts bell and log out, shown in the page header. */
  readonly actions?: ReactNode;
  readonly children: ReactNode;
}

const ICONS: Partial<Record<CommonNavLabelKey, IconName>> = {
  home: "home",
  collections: "collections",
  sales: "sales",
  loan: "loan",
  application: "application",
  share: "share",
};

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600";

export function AppShell({
  navItems = [],
  roleBadge,
  maxWidth = "wide",
  floating,
  actions,
  children,
}: AppShellProps) {
  const pathname = usePathname() ?? "/";
  const tBrand = useTranslations("common.brand");
  const tA11y = useTranslations("common.a11y");
  const tNav = useTranslations("common.nav");
  const hasMenu = navItems.length > 0;
  const width = maxWidth === "narrow" ? "max-w-3xl" : "max-w-6xl";
  const tag = [roleBadge, tBrand("demoShort")].filter(Boolean).join(" · ");

  const brand = (
    <Link
      href="/"
      translate="no"
      className={`inline-flex min-h-11 items-center gap-2 rounded-md text-xl font-semibold tracking-tight ${FOCUS}`}
    >
      <BrandMark />
      {tBrand("name")}
    </Link>
  );

  return (
    <div className={`min-h-screen bg-slate-50 text-slate-900 ${hasMenu ? "lg:pl-56" : ""}`}>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-brand-700 focus:px-4 focus:py-2.5 focus:text-sm focus:font-medium focus:text-white focus:shadow-md"
      >
        {tA11y("skipToContent")}
      </a>

      {hasMenu ? (
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-56 flex-col bg-navy px-3 pb-5 text-white lg:flex">
          <div className="border-b border-white/15 px-2 py-3">{brand}</div>
          <nav aria-label={tA11y("primaryNavigation")} className="mt-5 space-y-1">
            {navItems.map((item) => {
              const active = isNavItemActive(pathname, item);
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-11 items-center gap-3 rounded-md px-3 text-sm font-medium transition-colors ${FOCUS} ${
                    active
                      ? "bg-brand-800 text-white shadow-[inset_3px_0_#48c8ad]"
                      : "text-slate-300 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icon name={ICONS[item.labelKey] ?? "home"} />
                  {tNav(item.labelKey)}
                </Link>
              );
            })}
          </nav>
          <p className="mt-auto border-t border-white/15 px-2 pt-4 text-xs text-slate-300">
            {tag}
          </p>
        </aside>
      ) : null}

      <header className={`bg-navy text-white ${hasMenu ? "lg:bg-transparent lg:text-slate-900" : ""}`}>
        <div
          className={`mx-auto flex w-full ${width} flex-wrap items-center justify-between gap-x-3 px-4 py-2 sm:px-6 lg:px-8 ${hasMenu ? "lg:justify-end lg:pt-4 lg:pb-0" : ""}`}
        >
          <div className={hasMenu ? "lg:hidden" : ""}>{brand}</div>
          <LanguageSwitcher />
          <div className={`flex w-full items-center justify-between gap-3 ${hasMenu ? "lg:w-auto" : ""}`}>
            <p className={`pb-1 text-xs text-slate-300 ${hasMenu ? "lg:hidden" : ""}`}>{tag}</p>
            <div className="flex shrink-0 items-center gap-1">{actions}</div>
          </div>
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className={`mx-auto w-full ${width} px-4 py-5 focus:outline-none sm:px-6 lg:px-8 ${
          hasMenu ? "pb-40 lg:pt-3 lg:pb-24" : "sm:py-10"
        }`}
      >
        {children}
      </main>

      {floating}

      {hasMenu ? (
        <nav
          aria-label={tA11y("sectionNavigation")}
          className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white px-2 pt-1 pb-1.5 lg:hidden"
        >
          <ul className="mx-auto grid max-w-lg auto-cols-fr grid-flow-col gap-1">
            {navItems
              .filter((item) => !item.wideOnly)
              .map((item) => {
                const active = isNavItemActive(pathname, item);
                return (
                  <li key={item.id}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={`flex min-h-13 flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-center text-[11px] leading-tight font-medium transition-colors ${FOCUS} ${
                        active
                          ? "bg-brand-50 text-brand-800"
                          : "text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      <Icon name={ICONS[item.labelKey] ?? "home"} />
                      {tNav(item.labelKey)}
                    </Link>
                  </li>
                );
              })}
          </ul>
        </nav>
      ) : null}
    </div>
  );
}
