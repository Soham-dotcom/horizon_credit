"use client";

import { useLocale } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { CurrencyAmount } from "@/components/shared";
import { formatCompactInrFromPaise, formatInrFromPaise } from "@/lib/format";
import { resolveLocale } from "@/lib/i18n/config";

/** Labels come from the server so both sides render the same month names. */
export interface MonthLabel {
  readonly key: string;
  readonly short: string;
  readonly long: string;
}

export interface ChartSeries {
  readonly name: string;
  readonly color: string;
  readonly values: readonly number[];
}

export const CHART_COLORS = { first: "#009883", second: "#d96a1c" } as const;

const H = 190;
/** Room on the left for the scale, so labels never cover a bar. */
const GUTTER = 56;
const TOP = 14;
const BOTTOM = 166;
const MUTED_BAR = "#9bd6cc";

/** Round tick values from the lowest to the highest amount, always with zero. */
function ticksFor(values: readonly number[]): number[] {
  const low = Math.min(0, ...values);
  const high = Math.max(0, ...values);
  const rough = (high - low || 1) / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map((n) => n * power).find((n) => n >= rough) ?? rough;
  const ticks: number[] = [];
  for (let i = Math.floor(low / step); i <= Math.ceil(high / step); i += 1) {
    ticks.push(i * step);
  }
  return ticks;
}

/**
 * Twelve months as bars or lines. Each month is a real button, so touch,
 * mouse and keyboard all reach the same amounts. A table sits beside it.
 */
export function MonthChart({
  label,
  mode,
  months,
  series,
  selected,
  onSelect,
}: {
  readonly label: string;
  readonly mode: "bar" | "line";
  readonly months: readonly MonthLabel[];
  readonly series: readonly ChartSeries[];
  readonly selected: number;
  readonly onSelect: (index: number) => void;
}) {
  const locale = resolveLocale(useLocale());
  const frame = useRef<HTMLDivElement>(null);
  // Drawn at the real width, so labels stay the same size on every screen.
  const [W, setWidth] = useState(300);
  useEffect(() => {
    const element = frame.current;
    if (!element) {
      return;
    }
    const observer = new ResizeObserver(([entry]) => {
      if (entry && entry.contentRect.width > 0) {
        setWidth(Math.round(entry.contentRect.width));
      }
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const ticks = ticksFor(series.flatMap((s) => s.values));
  const min = ticks[0] ?? 0;
  const max = ticks.at(-1) ?? 1;
  const slot = (W - GUTTER) / months.length;
  const bar = Math.min(24, slot - 5);
  const x = (index: number) => GUTTER + slot * (index + 0.5);
  const y = (value: number) => BOTTOM - ((value - min) / (max - min)) * (BOTTOM - TOP);

  return (
    <figure className="max-w-2xl">
      <figcaption className="text-sm font-semibold text-slate-900">{label}</figcaption>
      {series.length > 1 ? (
        <ul className="mt-1 flex flex-wrap gap-x-4 text-xs text-slate-700">
          {series.map((s) => (
            <li key={s.name} className="flex items-center gap-1.5">
              <span aria-hidden="true" className="h-0.5 w-4" style={{ background: s.color }} />
              {s.name}
            </li>
          ))}
        </ul>
      ) : null}
      <div ref={frame} className="relative mt-2">
        <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" aria-hidden="true">
          {ticks.map((tick) => (
            <line
              key={tick}
              x1={GUTTER}
              x2={W}
              y1={y(tick)}
              y2={y(tick)}
              stroke={tick === 0 ? "#64748b" : "#e2e8f0"}
              strokeWidth={1}
            />
          ))}
          {mode === "line" ? (
            <line x1={x(selected)} x2={x(selected)} y1={TOP} y2={BOTTOM} stroke="#94a3b8" />
          ) : null}
          {series.map((s) =>
            mode === "bar" ? (
              s.values.map((value, index) => {
                const height = Math.max(0, y(0) - y(value));
                const r = Math.min(4, height);
                const left = x(index) - bar / 2;
                return (
                  <path
                    key={months[index]?.key ?? index}
                    d={`M${left} ${y(0)}v${-(height - r)}q0 ${-r} ${r} ${-r}h${bar - 2 * r}q${r} 0 ${r} ${r}v${height - r}z`}
                    fill={index === selected ? s.color : MUTED_BAR}
                  />
                );
              })
            ) : (
              <g key={s.name}>
                <polyline
                  points={s.values.map((value, index) => `${x(index)},${y(value)}`).join(" ")}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={2}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
                <circle
                  cx={x(selected)}
                  cy={y(s.values[selected] ?? 0)}
                  r={4.5}
                  fill={s.color}
                  stroke="#fff"
                  strokeWidth={2}
                />
              </g>
            ),
          )}
          {ticks.map((tick) => (
            <text
              key={tick}
              x={GUTTER - 5}
              y={y(tick) + 4}
              fontSize={11}
              textAnchor="end"
              fill="#475569"
            >
              {formatCompactInrFromPaise(tick, locale, 0)}
            </text>
          ))}
          {months.map((month, index) =>
            index % 2 === 0 ? (
              <text key={month.key} x={x(index)} y={H - 6} fontSize={11} textAnchor="middle" fill="#475569">
                {month.short}
              </text>
            ) : null,
          )}
        </svg>
        <div
          className="absolute inset-y-0 right-0 grid grid-cols-12"
          style={{ left: `${(GUTTER / W) * 100}%` }}
        >
          {months.map((month, index) => (
            <button
              key={month.key}
              type="button"
              aria-pressed={index === selected}
              aria-label={`${month.long}: ${series
                .map((s) =>
                  [series.length > 1 ? s.name : "", formatInrFromPaise(s.values[index] ?? 0)]
                    .filter(Boolean)
                    .join(" "),
                )
                .join(", ")}`}
              onClick={() => onSelect(index)}
              className="rounded-sm hover:bg-slate-900/5 focus-visible:outline-2 focus-visible:outline-slate-900"
            />
          ))}
        </div>
      </div>
    </figure>
  );
}

/** The same amounts as the chart, for anyone who prefers a table. */
export function MonthTable({
  summary,
  monthHeading,
  months,
  series,
}: {
  readonly summary: string;
  readonly monthHeading: string;
  readonly months: readonly MonthLabel[];
  readonly series: readonly ChartSeries[];
}) {
  return (
    <details>
      <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium text-slate-900 underline underline-offset-4">
        {summary}
      </summary>
      <table className="w-full text-xs sm:text-sm">
        <thead>
          <tr className="border-b border-slate-300 text-left text-slate-600">
            <th scope="col" className="py-2 pr-2 font-medium">{monthHeading}</th>
            {series.map((s) => (
              <th key={s.name} scope="col" className="py-2 pl-2 text-right font-medium">{s.name}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {months.map((month, index) => (
            <tr key={month.key} className="border-b border-slate-100">
              <th scope="row" className="py-2 pr-2 text-left font-normal text-slate-700">{month.long}</th>
              {series.map((s) => (
                <td key={s.name} className="py-2 pl-2 text-right font-medium text-slate-950">
                  <CurrencyAmount paise={s.values[index] ?? 0} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}
