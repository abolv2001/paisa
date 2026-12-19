import { formatRupees } from "@/lib/finance/transactions";
import { moneyToPaise } from "@/lib/finance/money";

const COLORS = ["#667236", "#d18c32", "#d96b52", "#56809b", "#9a6d9d", "#58a58a"];
const RADIUS = 40;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export type ExpenseCategory = {
  id: string;
  name: string;
  amount: string;
};

export function ExpenseBreakdownChart({
  categories,
  total,
}: {
  categories: ExpenseCategory[];
  total: string;
}) {
  const totalPaise = moneyToPaise(total) ?? BigInt("0");
  const segments = categories.reduce<
    Array<ExpenseCategory & { index: number; length: number; offset: number }>
  >((previousSegments, category, index) => {
    const amount = moneyToPaise(category.amount) ?? BigInt("0");
    const length =
      totalPaise > BigInt("0")
        ? (Number(amount) / Number(totalPaise)) * CIRCUMFERENCE
        : 0;
    const previousSegment = previousSegments[previousSegments.length - 1];
    const offset = previousSegment
      ? previousSegment.offset + previousSegment.length
      : 0;

    return [...previousSegments, { ...category, index, length, offset }];
  }, []);

  return (
    <div className="grid items-center gap-6 sm:grid-cols-[minmax(180px,0.8fr)_1fr]">
      <div className="relative mx-auto aspect-square w-full max-w-56">
        <svg
          viewBox="0 0 100 100"
          role="img"
          aria-label={`Expense breakdown, total ${formatRupees(total)}`}
          className="-rotate-90"
        >
          <circle
            cx="50"
            cy="50"
            r={RADIUS}
            fill="none"
            stroke="var(--border)"
            strokeWidth="16"
          />
          {segments.map((segment) => (
            <circle
              key={segment.id}
              cx="50"
              cy="50"
              r={RADIUS}
              fill="none"
              stroke={COLORS[segment.index % COLORS.length]}
              strokeWidth="16"
              strokeDasharray={`${segment.length} ${CIRCUMFERENCE - segment.length}`}
              strokeDashoffset={-segment.offset}
            />
          ))}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xs text-muted">Total expenses</span>
          <span className="mt-1 text-center text-sm font-semibold">
            {formatRupees(total)}
          </span>
        </div>
      </div>

      {categories.length === 0 ? (
        <p className="text-sm text-muted">No expenses recorded for this month.</p>
      ) : (
        <ul className="space-y-3">
          {segments.map((category) => {
            const amount = moneyToPaise(category.amount) ?? BigInt("0");
            const percentage =
              totalPaise > BigInt("0")
                ? (Number(amount) / Number(totalPaise)) * 100
                : 0;

            return (
              <li
                key={category.id}
                className="flex items-center justify-between gap-4 text-sm"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{
                      backgroundColor: COLORS[category.index % COLORS.length],
                    }}
                  />
                  <span className="truncate">{category.name}</span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="font-medium">{formatRupees(category.amount)}</span>
                  <span className="ml-2 text-xs text-muted">
                    {percentage.toFixed(0)}%
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
