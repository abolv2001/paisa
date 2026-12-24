"use client";

import { formatRupees } from "@/lib/finance/format";
import { moneyToPaise } from "@/lib/finance/money";

const PALETTE = [
  "#667236",
  "#d18c32",
  "#d96b52",
  "#56809b",
  "#9a6d9d",
  "#58a58a",
  "#8c7a48",
];

function toNumber(amount: string | number) {
  const str = String(amount).trim();
  const neg = str.startsWith("-");
  const paise = moneyToPaise(neg ? str.slice(1) : str) ?? BigInt("0");
  const num = Number(paise) / 100;
  return neg ? -num : num;
}

function formatCompactRupees(value: number) {
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs >= 10_000_000) {
    return `${sign}₹${(abs / 10_000_000).toFixed(1)}Cr`;
  }
  if (abs >= 100_000) {
    return `${sign}₹${(abs / 100_000).toFixed(1)}L`;
  }
  if (abs >= 1_000) {
    return `${sign}₹${(abs / 1_000).toFixed(1)}k`;
  }
  return `${sign}₹${Math.round(abs)}`;
}

export function DonutBreakdownChart({
  items,
  total,
  centerLabel,
  emptyMessage,
}: {
  items: Array<{ id: string; name: string; amount: string }>;
  total: string;
  centerLabel: string;
  emptyMessage: string;
}) {
  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  const totalPaise = moneyToPaise(total) ?? BigInt("0");

  const segments = items.reduce<
    Array<{ id: string; name: string; amount: string; index: number; length: number; offset: number }>
  >((acc, item, index) => {
    const amount = moneyToPaise(item.amount) ?? BigInt("0");
    const length =
      totalPaise > BigInt("0")
        ? (Number(amount) / Number(totalPaise)) * circumference
        : 0;
    const prev = acc[acc.length - 1];
    const offset = prev ? prev.offset + prev.length : 0;
    return [...acc, { ...item, index, length, offset }];
  }, []);

  return (
    <div className="grid items-center gap-6 sm:grid-cols-[minmax(170px,0.75fr)_1fr]">
      <div className="relative mx-auto aspect-square w-full max-w-52">
        <svg
          viewBox="0 0 100 100"
          role="img"
          aria-label={`${centerLabel}: ${formatRupees(total)}`}
          className="-rotate-90"
        >
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            stroke="var(--border)"
            strokeWidth="15"
          />
          {segments.map((segment) => (
            <circle
              key={segment.id}
              cx="50"
              cy="50"
              r={radius}
              fill="none"
              stroke={PALETTE[segment.index % PALETTE.length]}
              strokeWidth="15"
              strokeDasharray={`${segment.length} ${circumference - segment.length}`}
              strokeDashoffset={-segment.offset}
            />
          ))}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4">
          <span className="text-[11px] font-medium text-muted">{centerLabel}</span>
          <span className="mt-0.5 text-center text-sm font-bold">
            {formatRupees(total)}
          </span>
        </div>
      </div>

      {items.length === 0 ? (
        <p className="text-sm text-muted">{emptyMessage}</p>
      ) : (
        <ul className="space-y-2.5">
          {segments.slice(0, 8).map((item) => {
            const amount = moneyToPaise(item.amount) ?? BigInt("0");
            const pct =
              totalPaise > BigInt("0")
                ? (Number(amount) / Number(totalPaise)) * 100
                : 0;

            return (
              <li
                key={item.id}
                className="flex items-center justify-between gap-3 text-sm"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{
                      backgroundColor: PALETTE[item.index % PALETTE.length],
                    }}
                  />
                  <span className="truncate">{item.name}</span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="font-semibold">{formatRupees(item.amount)}</span>
                  <span className="ml-2 text-xs text-muted">{pct.toFixed(0)}%</span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function IncomeExpenseBarChart({
  data,
}: {
  data: Array<{ label: string; income: string; expenses: string }>;
}) {
  if (data.length === 0) {
    return <p className="text-sm text-muted">No monthly data available.</p>;
  }

  const values = data.map((d) => ({
    label: d.label,
    income: toNumber(d.income),
    expenses: toNumber(d.expenses),
  }));
  const maxVal = Math.max(
    1,
    ...values.flatMap((v) => [v.income, v.expenses])
  );

  const width = 620;
  const height = 230;
  const padLeft = 58;
  const padRight = 16;
  const padTop = 16;
  const padBottom = 34;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;
  const groupW = chartW / values.length;
  const barW = Math.min(20, Math.max(8, groupW * 0.28));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs bg-primary" />
          Income
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs bg-[#d96b52]" />
          Expenses
        </span>
      </div>
      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label="Monthly Income vs Expenses bar chart"
          className="h-auto w-full min-w-[420px]"
        >
          {[0, 0.25, 0.5, 0.75, 1].map((tick) => {
            const y = padTop + chartH * (1 - tick);
            const val = maxVal * tick;
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="var(--border)"
                  strokeDasharray="3 3"
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-[var(--muted)] text-[10px]"
                >
                  {formatCompactRupees(val)}
                </text>
              </g>
            );
          })}

          {values.map((item, idx) => {
            const cx = padLeft + groupW * idx + groupW / 2;
            const incH = (item.income / maxVal) * chartH;
            const expH = (item.expenses / maxVal) * chartH;

            return (
              <g key={item.label}>
                <rect
                  x={cx - barW - 2}
                  y={padTop + chartH - incH}
                  width={barW}
                  height={Math.max(1, incH)}
                  rx={4}
                  fill="var(--primary)"
                >
                  <title>{`${item.label} Income: ${formatCompactRupees(item.income)}`}</title>
                </rect>
                <rect
                  x={cx + 2}
                  y={padTop + chartH - expH}
                  width={barW}
                  height={Math.max(1, expH)}
                  rx={4}
                  fill="#d96b52"
                >
                  <title>{`${item.label} Expenses: ${formatCompactRupees(item.expenses)}`}</title>
                </rect>
                <text
                  x={cx}
                  y={height - 10}
                  textAnchor="middle"
                  className="fill-[var(--muted)] text-[10px]"
                >
                  {item.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

export function TrendLineChart({
  data,
  series,
  valueKind = "currency",
  ariaLabel,
}: {
  data: Array<{ label: string; values: number[] }>;
  series: Array<{ name: string; color: string }>;
  valueKind?: "currency" | "percent";
  ariaLabel: string;
}) {
  if (data.length === 0) {
    return <p className="text-sm text-muted">No trend data available.</p>;
  }

  const allValues = data.flatMap((d) => d.values);
  const rawMin = Math.min(0, ...allValues);
  const rawMax = Math.max(1, ...allValues);
  const span = Math.max(1, rawMax - rawMin);

  const width = 560;
  const height = 210;
  const padLeft = 58;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 32;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  const getX = (index: number) =>
    data.length === 1
      ? padLeft + chartW / 2
      : padLeft + (index / (data.length - 1)) * chartW;
  const getY = (val: number) => padTop + chartH - ((val - rawMin) / span) * chartH;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-muted">
        {series.map((s) => (
          <span key={s.name} className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: s.color }}
            />
            {s.name}
          </span>
        ))}
      </div>
      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={ariaLabel}
          className="h-auto w-full min-w-[380px]"
        >
          {[0, 0.25, 0.5, 0.75, 1].map((tick) => {
            const val = rawMin + span * tick;
            const y = getY(val);
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="var(--border)"
                  strokeDasharray="3 3"
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-[var(--muted)] text-[10px]"
                >
                  {valueKind === "percent"
                    ? `${val.toFixed(0)}%`
                    : formatCompactRupees(val)}
                </text>
              </g>
            );
          })}

          {series.map((s, sIdx) => {
            const points = data.map((d, i) => ({
              x: getX(i),
              y: getY(d.values[sIdx] ?? 0),
              val: d.values[sIdx] ?? 0,
              label: d.label,
            }));
            const pathD = points
              .map((pt, i) => `${i === 0 ? "M" : "L"} ${pt.x} ${pt.y}`)
              .join(" ");

            return (
              <g key={s.name}>
                <path
                  d={pathD}
                  fill="none"
                  stroke={s.color}
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {points.map((pt) => (
                  <circle
                    key={`${s.name}-${pt.label}`}
                    cx={pt.x}
                    cy={pt.y}
                    r="3.8"
                    fill={s.color}
                    stroke="var(--surface)"
                    strokeWidth="1.5"
                  >
                    <title>
                      {`${pt.label} · ${s.name}: ${
                        valueKind === "percent"
                          ? `${pt.val.toFixed(1)}%`
                          : formatCompactRupees(pt.val)
                      }`}
                    </title>
                  </circle>
                ))}
              </g>
            );
          })}

          {data.map((d, i) => (
            <text
              key={d.label}
              x={getX(i)}
              y={height - 10}
              textAnchor="middle"
              className="fill-[var(--muted)] text-[10px]"
            >
              {d.label}
            </text>
          ))}
        </svg>
      </div>
    </div>
  );
}

export function HorizontalComparisonBars({
  items,
  emptyMessage,
}: {
  items: Array<{
    id: string;
    label: string;
    sublabel?: string;
    amount: string;
    color?: string;
  }>;
  emptyMessage: string;
}) {
  if (items.length === 0) {
    return <p className="text-sm text-muted">{emptyMessage}</p>;
  }

  const maxVal = Math.max(1, ...items.map((i) => Math.abs(toNumber(i.amount))));

  return (
    <ul className="space-y-3.5">
      {items.map((item, idx) => {
        const val = Math.abs(toNumber(item.amount));
        const pct = Math.min(100, (val / maxVal) * 100);
        const color = item.color ?? PALETTE[idx % PALETTE.length];

        return (
          <li key={item.id} className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <div className="min-w-0">
                <span className="truncate font-medium">{item.label}</span>
                {item.sublabel && (
                  <span className="ml-2 text-xs text-muted">{item.sublabel}</span>
                )}
              </div>
              <span className="shrink-0 font-semibold">{formatRupees(item.amount)}</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-background">
              <div
                className="h-full rounded-full transition-all"
                style={{ width: `${Math.max(2, pct)}%`, backgroundColor: color }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function ProgressMeter({
  label,
  valueLabel,
  percentage,
  color = "var(--primary)",
}: {
  label: string;
  valueLabel: string;
  percentage: number;
  color?: string;
}) {
  const clamped = Math.max(0, Math.min(100, percentage));
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-medium text-muted">{label}</span>
        <span className="font-semibold text-foreground">{valueLabel}</span>
      </div>
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-background">
        <div
          className="h-full rounded-full transition-all"
          style={{ width: `${clamped}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
}
