import type { ReactNode } from "react";

const PATHS = {
  home: <path d="M4 11.5 12 5l8 6.5M6.5 10v9h11v-9M10 19v-5h4v5" />,
  collections: <path d="M7 4h10v16l-2.5-1.6L12 20l-2.5-1.6L7 20zM10 9h4M10 12.5h4" />,
  sales: <path d="M5 19V11M10 19V5M15 19v-6M20 19V8M3 19h18" />,
  loan: <path d="M4 19V9l5 3V9l5 3V6h6v13zM8 16h1M12 16h1M16 16h1" />,
  application: <path d="M7 4h7l4 4v12H7zM14 4v4h4M10 12h5M10 15.5h5" />,
  share: <path d="M12 4l7 3v5c0 4-3 6.7-7 8-4-1.3-7-4-7-8V7zM9 12l2.2 2.2L15.5 10" />,
  cash: <path d="M4 8h15v11H4zM4 8l11-3v3M15.5 13.5h.5" />,
  bank: <path d="M4 10l8-5 8 5zM6 10v7M10 10v7M14 10v7M18 10v7M4 19.5h16" />,
  ask: <path d="M5 5h14v11h-7l-4 3.5V16H5zM9 9h6M9 12h4" />,
  arrow: <path d="M9 6l6 6-6 6" />,
  alert: <path d="M12 5l8.5 14.5h-17zM12 10.5v4M12 17v.3" />,
  bell: <path d="M6 17h12l-1.5-2.5V10a4.5 4.5 0 0 0-9 0v4.5zM10.5 19.5h3" />,
  logout: <path d="M13 5H5v14h8M10 12h10M16.5 8.5 20 12l-3.5 3.5" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof PATHS;

/** Decorative only. Every icon sits beside a written label. */
export function Icon({
  name,
  className = "h-5 w-5",
}: {
  readonly name: IconName;
  readonly className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
    >
      {PATHS[name]}
    </svg>
  );
}

/** The same sunrise mark the lender workspace uses. */
export function BrandMark() {
  return (
    <svg width="30" height="26" viewBox="0 0 34 30" aria-hidden="true" className="shrink-0">
      <path className="fill-gold" d="M5 15a12 12 0 0 1 24 0z" />
      <path fill="currentColor" d="M0 17h34l-4 5H4zm6 7h22l-5 5H11z" />
    </svg>
  );
}
