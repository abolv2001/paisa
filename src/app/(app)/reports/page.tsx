import { Suspense } from "react";
import { io } from "next/cache";
import { getLoans, getLoanDisplayStatus } from "@/lib/finance/loans";
import { moneyToPaise } from "@/lib/finance/money";
import { formatRupees } from "@/lib/finance/transactions";
import { getMonthlyFinanceReport } from "@/lib/finance/reports";
import { ExpenseBreakdownChart } from "@/components/reports/expense-breakdown-chart";

type ReportsPageProps = {
  searchParams: Promise<{ month?: string | string[] }>;
};

function isValidMonth(value: string) {
  const match = /^(\d{4})-(\d{2})$/.exec(value);
  if (!match) {
    return false;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  return year >= 1900 && year <= 9998 && month >= 1 && month <= 12;
}

function getCurrentMonth() {
  const parts = new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "2-digit",
    timeZone: "Asia/Kolkata",
  }).formatToParts(new Date());
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  if (!year || !month) {
    throw new Error("Could not determine the current reporting month.");
  }
  return `${year}-${month}`;
}

function sumAmounts(amounts: Array<string | number>, ignoreNegative = false) {
  let total = BigInt("0");
  for (const amount of amounts) {
    const value = String(amount);
    if (value.startsWith("-")) {
      if (ignoreNegative) {
        continue;
      }
    }
    const paise = moneyToPaise(value);
    if (paise === null) {
      throw new Error("Cannot total an invalid loan amount.");
    }
    total += paise;
  }
  return `${total / BigInt("100")}.${(total % BigInt("100"))
    .toString()
    .padStart(2, "0")}`;
}

export default function ReportsPage({ searchParams }: ReportsPageProps) {
  return (
    <Suspense fallback={<ReportsFallback />}>
      <ReportsContent searchParams={searchParams} />
    </Suspense>
  );
}

async function ReportsContent({ searchParams }: ReportsPageProps) {
  const params = await searchParams;
  await io();

  const currentMonth = getCurrentMonth();
  const requestedMonth = Array.isArray(params.month) ? "" : params.month;
  const invalidMonth =
    requestedMonth !== undefined && !isValidMonth(requestedMonth);
  const month = invalidMonth || requestedMonth === undefined
    ? currentMonth
    : requestedMonth;

  const [report, loans] = await Promise.all([
    getMonthlyFinanceReport(month),
    getLoans(),
  ]);
  const activeLoans = loans.filter(
    (loan) => getLoanDisplayStatus(loan) === "Active"
  );
  const averageRemainingMonths = activeLoans.length
    ? (
        activeLoans.reduce(
          (total, loan) => total + loan.remaining_tenure_months,
          0
        ) / activeLoans.length
      ).toFixed(1)
    : null;
  const pendingLoanTotal = sumAmounts(
    loans.map((loan) => loan.outstanding_balance),
    true
  );
  const repaidLoanTotal = sumAmounts(
    loans.map((loan) => loan.repaid_amount)
  );
  const monthLabel = new Intl.DateTimeFormat("en-IN", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${month}-01T00:00:00.000Z`));

  return (
    <div className="space-y-7">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">
            Money overview
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
            Reports
          </h1>
          <p className="mt-2 text-sm text-muted">
            Income, spending, account balances, and loan progress at a glance.
          </p>
        </div>
        <form action="/reports" method="get" className="flex items-end gap-2">
          <div className="space-y-1.5">
            <label htmlFor="report-month" className="text-xs font-medium text-muted">
              Reporting month
            </label>
            <input
              id="report-month"
              name="month"
              type="month"
              required
              defaultValue={month}
              className="min-h-10 rounded-xl border border-border bg-surface px-3 text-sm text-foreground outline-none focus-visible:border-primary"
            />
          </div>
          <button
            type="submit"
            className="min-h-10 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
          >
            View
          </button>
        </form>
      </header>

      {invalidMonth && (
        <p
          role="alert"
          className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300"
        >
          That month is invalid. Showing the current month instead.
        </p>
      )}

      <section aria-label={`Income and expenses for ${monthLabel}`}>
        <div className="mb-3">
          <h2 className="font-semibold">{monthLabel}</h2>
          <p className="mt-1 text-xs text-muted">Income and expenses recorded during this month.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <SummaryCard
            label="Total income"
            amount={report.incomeTotal}
            tone="income"
          />
          <SummaryCard
            label="Total expenses"
            amount={report.expenseTotal}
            tone="expense"
          />
        </div>
      </section>

      <section aria-labelledby="accounts-heading">
        <div className="mb-3">
          <h2 id="accounts-heading" className="font-semibold">Account balances</h2>
          <p className="mt-1 text-xs text-muted">
            Based on recorded income and expense entries. Opening balances, savings deposits, money lent, and bank sync are not included.
          </p>
        </div>
        <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
          {report.accountBalances.map((account) => (
            <SummaryCard
              key={account.mode}
              label={account.label}
              amount={account.balance}
            />
          ))}
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
        <section
          aria-labelledby="expense-breakdown-heading"
          className="rounded-3xl border border-border bg-surface p-5 sm:p-7"
        >
          <div className="mb-5">
            <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">
              {monthLabel}
            </p>
            <h2 id="expense-breakdown-heading" className="mt-1 text-lg font-semibold">
              Expenses by category
            </h2>
          </div>
          <ExpenseBreakdownChart
            categories={report.expenseCategories}
            total={report.expenseTotal}
          />
        </section>

        <section
          aria-labelledby="loan-overview-heading"
          className="rounded-3xl border border-border bg-surface p-5 sm:p-7"
        >
          <div className="mb-5">
            <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">
              Borrowing
            </p>
            <h2 id="loan-overview-heading" className="mt-1 text-lg font-semibold">
              Loan overview
            </h2>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <SummaryCard label="Total pending loan" amount={pendingLoanTotal} />
            <SummaryCard label="Total loan repaid" amount={repaidLoanTotal} />
            <div className="rounded-2xl border border-border bg-background p-4">
              <p className="text-xs font-medium text-muted">Average remaining months</p>
              <p className="mt-2 text-xl font-semibold tracking-tight">
                {averageRemainingMonths ?? "—"}
                {averageRemainingMonths !== null && (
                  <span className="ml-1 text-sm font-medium text-muted">months</span>
                )}
              </p>
              <p className="mt-1 text-xs text-muted">
                Across {activeLoans.length} active {activeLoans.length === 1 ? "loan" : "loans"}
              </p>
            </div>
          </div>
          <p className="mt-4 text-xs leading-5 text-muted">
            Loan repaid includes recorded EMI interest; pending loan is the remaining principal.
          </p>
        </section>
      </div>
    </div>
  );
}

function SummaryCard({
  label,
  amount,
  tone,
}: {
  label: string;
  amount: string;
  tone?: "income" | "expense";
}) {
  return (
    <article className="rounded-2xl border border-border bg-surface p-4 sm:p-5">
      <p className="text-xs font-medium text-muted">{label}</p>
      <p
        className={`mt-2 text-xl font-semibold tracking-tight ${
          tone === "income"
            ? "text-primary"
            : tone === "expense"
              ? "text-foreground"
              : ""
        }`}
      >
        {formatRupees(amount)}
      </p>
    </article>
  );
}

function ReportsFallback() {
  return (
    <div
      aria-busy="true"
      className="rounded-3xl border border-border bg-surface p-8 text-sm text-muted"
    >
      Loading your reports…
    </div>
  );
}
