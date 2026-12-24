"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { LanguageSwitcher } from "./language-switcher";
import {
  type AppNavItem,
  FOUNDATION_NAV_ITEMS,
  isNavItemActive,
} from "./navigation";

export interface AppShellProps {
  readonly navItems?: readonly AppNavItem[];
  readonly roleBadge?: string;
  readonly maxWidth?: "narrow" | "wide";
  readonly showMobileBottomNav?: boolean;
  readonly children: ReactNode;
}

export function AppShell({
  navItems = FOUNDATION_NAV_ITEMS,
  roleBadge,
  maxWidth = "wide",
  showMobileBottomNav = false,
  children,
}: AppShellProps) {
  const pathname = usePathname() ?? "/";
  const tBrand = useTranslations("common.brand");
  const tA11y = useTranslations("common.a11y");
  const tNav = useTranslations("common.nav");

  const containerWidth =
    maxWidth === "narrow" ? "max-w-3xl" : "max-w-6xl";

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-slate-900 focus:px-4 focus:py-2.5 focus:text-sm focus:font-medium focus:text-white focus:shadow-md"
      >
        {tA11y("skipToContent")}
      </a>

      <header className="border-b border-slate-200 bg-white">
        <div
          className={`mx-auto flex w-full ${containerWidth} flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href="/"
                translate="no"
                className="inline-flex min-h-11 items-center rounded-md px-1 text-lg font-semibold tracking-tight text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
              >
                {tBrand("name")}
              </Link>
              <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                {roleBadge ?? tBrand("demoBadge")}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
            {navItems.length > 0 ? (
              <nav
                aria-label={tA11y("primaryNavigation")}
                className={`flex-wrap items-center gap-1 ${showMobileBottomNav ? "hidden sm:flex" : "flex"}`}
              >
                {navItems.map((item) => {
                  const active = isNavItemActive(pathname, item);
                  return (
                    <Link
                      key={item.id}
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={`inline-flex min-h-11 items-center rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 ${
                        active
                          ? "bg-slate-900 text-white"
                          : "text-slate-700 hover:bg-slate-100 hover:text-slate-950"
                      }`}
                    >
                      {tNav(item.labelKey)}
                    </Link>
                  );
                })}
              </nav>
            ) : null}

            <LanguageSwitcher />
          </div>
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className={`mx-auto w-full ${containerWidth} flex-1 px-4 py-6 focus:outline-none sm:px-6 sm:py-8 lg:px-8 ${
          showMobileBottomNav ? "pb-24 sm:pb-8" : ""
        }`}
      >
        {children}
      </main>

      {showMobileBottomNav && navItems.length > 0 ? (
        <nav
          aria-label={tA11y("sectionNavigation")}
          className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white px-2 py-1.5 sm:hidden"
        >
          <ul className="grid grid-flow-col auto-cols-fr gap-1">
            {navItems.map((item) => {
              const active = isNavItemActive(pathname, item);
              return (
                <li key={item.id}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`flex min-h-11 items-center justify-center rounded-lg px-2 py-1.5 text-center text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 ${
                      active
                        ? "bg-slate-900 text-white"
                        : "text-slate-700 hover:bg-slate-100"
                    }`}
                  >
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
