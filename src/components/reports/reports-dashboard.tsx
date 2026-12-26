"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Coins,
  CreditCard,
  Download,
  FileSpreadsheet,
  HandCoins,
  Info,
  PiggyBank,
  Scale,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { formatRupees, formatTransactionDate } from "@/lib/finance/format";
import { moneyToPaise } from "@/lib/finance/money";
import {
  formatMonthLabel,
  type ReportPeriodMode,
} from "@/lib/finance/report-period";
import type { AnalyticsReport } from "@/lib/finance/reports";
import { exportReportToPdf, exportReportToXlsx } from "@/lib/finance/report-export";
import type { ReportSectionId } from "@/lib/finance/settings-types";
import type { UpcomingPaymentsData } from "@/lib/finance/upcoming";
import {
  DonutBreakdownChart,
  HorizontalComparisonBars,
  IncomeExpenseBarChart,
  ProgressMeter,
  TrendLineChart,
} from "@/components/reports/report-charts";

function toNum(amount: string | number) {
  const str = String(amount).trim();
  const neg = str.startsWith("-");
  const paise = moneyToPaise(neg ? str.slice(1) : str) ?? BigInt("0");
  const num = Number(paise) / 100;
  return neg ? -num : num;
}

const YEAR_OPTIONS = Array.from({ length: 8 }, (_, idx) => 2022 + idx);

export function ReportsDashboard({
  report,
  upcomingPayments,
  visibleSectionIds,
}: {
  report: AnalyticsReport;
  upcomingPayments: UpcomingPaymentsData;
  visibleSectionIds: ReportSectionId[];
}) {
  const showSection = (id: ReportSectionId) => visibleSectionIds.includes(id);
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [exporting, setExporting] = useState<"pdf" | "xlsx" | null>(null);

  const [periodMode, setPeriodMode] = useState<ReportPeriodMode>(report.period.mode);
  const [monthInput, setMonthInput] = useState(
    `${report.period.year}-${String(report.period.month).padStart(2, "0")}`
  );
  const [yearInput, setYearInput] = useState(String(report.period.year));
  const [quarterInput, setQuarterInput] = useState(String(report.period.quarter));
  const [fromInput, setFromInput] = useState(report.period.startDate);
  const [toInput, setToInput] = useState(report.period.endDateInclusive);

  function applyFilter(nextMode: ReportPeriodMode = periodMode) {
    const params = new URLSearchParams();
    params.set("period", nextMode);

    if (nextMode === "monthly") {
      params.set("month", monthInput);
    } else if (nextMode === "quarterly") {
      params.set("year", yearInput);
      params.set("quarter", quarterInput);
    } else if (nextMode === "yearly") {
      params.set("year", yearInput);
    } else {
      params.set("from", fromInput);
      params.set("to", toInput);
    }

    startTransition(() => {
      router.push(`/reports?${params.toString()}`);
    });
  }

  async function handleExport(kind: "pdf" | "xlsx") {
    setExporting(kind);
    try {
      if (kind === "pdf") {
        await exportReportToPdf(report);
      } else {
        await exportReportToXlsx(report);
      }
    } finally {
      setExporting(null);
    }
  }

  const { summary, incomeAndExpense, loans, savingsAndChitty, lending, insurance, netWorth, insights } =
    report;

  const isSurplus = !summary.netSavings.startsWith("-");
  const isNetWorthPositive = !summary.netWorth.startsWith("-");

  const totalBorrowedNum = toNum(loans.totalBorrowed);
  const principalRepaidNum = toNum(loans.totalPrincipalRepaid);
  const debtRepaidPct =
    totalBorrowedNum > 0 ? (principalRepaidNum / totalBorrowedNum) * 100 : 0;

  return (
    <div className="space-y-7">
      {/* Header & Exports */}
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">
            Personal Finance Analytics
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
            Reports
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            Showing live analytics for <span className="font-semibold text-foreground">{report.period.label}</span>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={exporting !== null}
            onClick={() => handleExport("pdf")}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-border bg-surface px-4 text-sm font-semibold transition hover:bg-primary-soft disabled:opacity-50"
          >
            <Download aria-hidden="true" size={16} className="text-rose-600 dark:text-rose-400" />
            {exporting === "pdf" ? "Exporting…" : "Export PDF"}
          </button>
          <button
            type="button"
            disabled={exporting !== null}
            onClick={() => handleExport("xlsx")}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
          >
            <FileSpreadsheet aria-hidden="true" size={16} />
            {exporting === "xlsx" ? "Exporting…" : "Export Excel"}
          </button>
        </div>
      </header>

      {/* Report Filters */}
      <section
        aria-label="Report period filters"
        className="rounded-3xl border border-border bg-surface p-4 shadow-xs sm:p-5"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex flex-wrap gap-1.5 rounded-2xl bg-background p-1">
            {(
              [
                ["monthly", "Monthly"],
                ["quarterly", "Quarterly"],
                ["yearly", "Yearly"],
                ["custom", "Custom Range"],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => {
                  setPeriodMode(mode);
                  if (mode !== "custom") {
                    applyFilter(mode);
                  }
                }}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                  periodMode === mode
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-muted hover:text-foreground"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <form
            onSubmit={(event) => {
              event.preventDefault();
              applyFilter();
            }}
            className="flex flex-wrap items-end gap-3"
          >
            {periodMode === "monthly" && (
              <div className="space-y-1">
                <label htmlFor="filter-month" className="block text-xs font-medium text-muted">
                  Month &amp; Year
                </label>
                <input
                  id="filter-month"
                  type="month"
                  value={monthInput}
                  onChange={(e) => setMonthInput(e.target.value)}
                  className="min-h-10 rounded-xl border border-border bg-background px-3 text-sm text-foreground outline-none focus-visible:border-primary"
                />
              </div>
            )}

            {periodMode === "quarterly" && (
              <>
                <div className="space-y-1">
                  <label htmlFor="filter-quarter" className="block text-xs font-medium text-muted">
                    Quarter
                  </label>
                  <select
                    id="filter-quarter"
                    value={quarterInput}
                    onChange={(e) => setQuarterInput(e.target.value)}
                    className="min-h-10 rounded-xl border border-border bg-background px-3 text-sm text-foreground outline-none focus-visible:border-primary"
                  >
                    <option value="1">Q1 (Jan–Mar)</option>
                    <option value="2">Q2 (Apr–Jun)</option>
                    <option value="3">Q3 (Jul–Sep)</option>
                    <option value="4">Q4 (Oct–Dec)</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label htmlFor="filter-q-year" className="block text-xs font-medium text-muted">
                    Year
                  </label>
                  <select
                    id="filter-q-year"
                    value={yearInput}
                    onChange={(e) => setYearInput(e.target.value)}
                    className="min-h-10 rounded-xl border border-border bg-background px-3 text-sm text-foreground outline-none focus-visible:border-primary"
                  >
                    {YEAR_OPTIONS.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            {periodMode === "yearly" && (
              <div className="space-y-1">
                <label htmlFor="filter-year" className="block text-xs font-medium text-muted">
                  Year
                </label>
                <select
                  id="filter-year"
                  value={yearInput}
                  onChange={(e) => setYearInput(e.target.value)}
                  className="min-h-10 rounded-xl border border-border bg-background px-3 text-sm text-foreground outline-none focus-visible:border-primary"
                >
                  {YEAR_OPTIONS.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {periodMode === "custom" && (
              <>
                <div className="space-y-1">
                  <label htmlFor="filter-from" className="flex items-center gap-1 text-xs font-medium text-muted">
                    <Calendar aria-hidden="true" size={12} />
                    From
                  </label>
                  <input
                    id="filter-from"
                    type="date"
                    value={fromInput}
                    onChange={(e) => setFromInput(e.target.value)}
                    className="min-h-10 rounded-xl border border-border bg-background px-3 text-sm text-foreground outline-none focus-visible:border-primary"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="filter-to" className="flex items-center gap-1 text-xs font-medium text-muted">
                    <Calendar aria-hidden="true" size={12} />
                    To
                  </label>
                  <input
                    id="filter-to"
                    type="date"
                    value={toInput}
                    onChange={(e) => setToInput(e.target.value)}
                    className="min-h-10 rounded-xl border border-border bg-background px-3 text-sm text-foreground outline-none focus-visible:border-primary"
                  />
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={isPending}
              className="min-h-10 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-60"
            >
              {isPending ? "Updating…" : "Apply"}
            </button>
          </form>
        </div>
      </section>

      {report.period.isInvalid && (
        <p
          role="alert"
          className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-300"
        >
          Invalid filter parameters were detected. Showing the nearest valid reporting period.
        </p>
      )}

      {/* 1. Financial Summary (8 KPI cards) */}
      {(showSection("summary_cards") || showSection("account_balances")) && (
        <section aria-label="Financial summary" className="space-y-3">
          {showSection("summary_cards") && (
            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard
            label="Total Income"
            value={formatRupees(summary.totalIncome)}
            subtext={report.period.label}
            icon={<ArrowDownLeft size={18} />}
            tone="positive"
          />
          <KpiCard
            label="Total Expenses"
            value={formatRupees(summary.totalExpenses)}
            subtext={`Avg ${formatRupees(incomeAndExpense.averageMonthlyExpense)}/mo`}
            icon={<ArrowUpRight size={18} />}
            tone="negative"
          />
          <KpiCard
            label="Net Savings"
            value={formatRupees(summary.netSavings)}
            subtext={isSurplus ? "Period surplus" : "Period deficit"}
            icon={<PiggyBank size={18} />}
            tone={isSurplus ? "positive" : "negative"}
          />
          <KpiCard
            label="Savings Rate"
            value={`${summary.savingsRate.toFixed(1)}%`}
            subtext="Of period income"
            icon={<TrendingUp size={18} />}
            tone={summary.savingsRate >= 20 ? "positive" : "neutral"}
          />
          <KpiCard
            label="Total Debt"
            value={formatRupees(summary.totalDebt)}
            subtext="Total principal borrowed"
            icon={<CreditCard size={18} />}
          />
          <KpiCard
            label="Outstanding Debt"
            value={formatRupees(summary.outstandingDebt)}
            subtext={`${loans.activeLoanCount} active loan(s)`}
            icon={<CreditCard size={18} />}
            tone="negative"
          />
          <KpiCard
            label="Total Receivables"
            value={formatRupees(summary.totalReceivables)}
            subtext={`${lending.pendingAccountsCount} pending account(s)`}
            icon={<HandCoins size={18} />}
          />
          <KpiCard
            label="Net Worth"
            value={formatRupees(summary.netWorth)}
            subtext="Assets minus liabilities"
            icon={<Scale size={18} />}
            tone={isNetWorthPositive ? "positive" : "negative"}
          />
            </div>
          )}

          {/* Account Balances Strip */}
          {showSection("account_balances") && (
            <div className="flex flex-col gap-3 rounded-2xl border border-border bg-surface px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-muted uppercase">
                <Wallet aria-hidden="true" size={15} className="text-primary" />
                <span>Liquid Account Balances (through {report.period.endDateInclusive})</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {report.accountBalances.map((acc) => (
                  <span
                    key={acc.mode}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold"
                  >
                    <span className="text-muted">{acc.label}:</span>
                    <span>{formatRupees(acc.balance)}</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* 8. Smart Financial Insights */}
      {showSection("smart_insights") && insights.length > 0 && (
        <section aria-labelledby="insights-heading" className="space-y-3">
          <div className="flex items-center gap-2">
            <Sparkles aria-hidden="true" size={18} className="text-primary" />
            <h2 id="insights-heading" className="text-lg font-semibold">
              Smart Financial Insights
            </h2>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {insights.map((item) => (
              <article
                key={item.id}
                className="rounded-2xl border border-border bg-surface p-4 shadow-xs"
              >
                <div className="flex items-start gap-3">
                  <span
                    className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                      item.tone === "positive"
                        ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400"
                        : item.tone === "warning"
                          ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                          : "bg-primary-soft text-primary"
                    }`}
                  >
                    {item.tone === "positive" ? (
                      <CheckCircle2 size={17} />
                    ) : item.tone === "warning" ? (
                      <AlertTriangle size={17} />
                    ) : (
                      <Info size={17} />
                    )}
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold">{item.title}</h3>
                    <p className="mt-1 text-xs leading-5 text-muted">{item.detail}</p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Upcoming Monthly Payments Analysis */}
      {showSection("upcoming_payments") && (
        <section aria-labelledby="upcoming-analysis-heading" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <SectionHeader
              id="upcoming-analysis-heading"
              eyebrow="Monthly Commitments"
              title={`Upcoming Payments (${formatMonthLabel(upcomingPayments.targetMonth)})`}
              subtitle="Mandatory monthly obligations, paid progress, and remaining dues"
            />
            <Link
              href={`/upcoming?month=${upcomingPayments.targetMonth}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 py-2 text-xs font-semibold transition hover:bg-primary-soft hover:text-primary"
            >
              <CalendarClock size={14} />
              Manage &amp; Mark Payments
              <ArrowRight size={13} />
            </Link>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <MiniStat
              label="Total Mandatory Planned"
              value={formatRupees(upcomingPayments.summary.totalPlanned)}
            />
            <MiniStat
              label="Paid So Far"
              value={formatRupees(upcomingPayments.summary.totalPaid)}
            />
            <MiniStat
              label="Remaining Due"
              value={formatRupees(upcomingPayments.summary.totalRemaining)}
            />
          </div>

          {upcomingPayments.items.length > 0 && (
            <div className="overflow-hidden rounded-3xl border border-border bg-surface shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-left text-sm">
                  <thead className="border-b border-border bg-background/60 text-xs text-muted uppercase">
                    <tr>
                      <th className="px-4 py-3">Purpose</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3 text-right">Planned</th>
                      <th className="px-4 py-3 text-right">Remaining</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {upcomingPayments.items.map((item) => (
                      <tr key={item.id}>
                        <td className="px-4 py-3 font-medium">{item.purpose}</td>
                        <td className="px-4 py-3 text-xs text-muted">{item.category}</td>
                        <td className="px-4 py-3 text-right font-semibold">
                          {formatRupees(item.plannedAmount)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {formatRupees(item.remainingAmount)}
                        </td>
                        <td className="px-4 py-3 capitalize text-xs font-semibold">
                          {item.status}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}

      {/* 2. Income & Expense Analytics */}
      {showSection("income_expense") && (
      <section aria-labelledby="income-expense-heading" className="space-y-4">
        <SectionHeader
          id="income-expense-heading"
          eyebrow="Cash Flow"
          title="Income & Expense Analytics"
          subtitle={`Period comparison vs ${incomeAndExpense.comparison.previousLabel}`}
        />

        <div className="grid gap-4 lg:grid-cols-3">
          <div className="rounded-3xl border border-border bg-surface p-5 shadow-xs lg:col-span-2">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-semibold">Monthly Income vs Expenses</h3>
                <p className="text-xs text-muted">
                  Comparison across {incomeAndExpense.monthlySeries.length} month(s)
                </p>
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                {incomeAndExpense.comparison.incomeChangePct !== null && (
                  <span className="rounded-lg bg-primary-soft px-2.5 py-1 font-semibold text-primary">
                    Income {incomeAndExpense.comparison.incomeChangePct >= 0 ? "+" : ""}
                    {incomeAndExpense.comparison.incomeChangePct}%
                  </span>
                )}
                {incomeAndExpense.comparison.expenseChangePct !== null && (
                  <span className="rounded-lg bg-background px-2.5 py-1 font-semibold text-muted">
                    Expenses {incomeAndExpense.comparison.expenseChangePct >= 0 ? "+" : ""}
                    {incomeAndExpense.comparison.expenseChangePct}%
                  </span>
                )}
              </div>
            </div>
            <IncomeExpenseBarChart data={incomeAndExpense.monthlySeries} />
          </div>

          <div className="space-y-4">
            <div className="rounded-3xl border border-border bg-surface p-5 shadow-xs">
              <h3 className="font-semibold">Period Comparison</h3>
              <p className="mt-1 text-xs text-muted">
                Vs {incomeAndExpense.comparison.previousLabel}
              </p>
              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex justify-between gap-2">
                  <dt className="text-muted">Previous Income</dt>
                  <dd className="font-semibold">
                    {formatRupees(incomeAndExpense.comparison.previousIncome)}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted">Previous Expenses</dt>
                  <dd className="font-semibold">
                    {formatRupees(incomeAndExpense.comparison.previousExpenses)}
                  </dd>
                </div>
                <div className="flex justify-between gap-2 border-t border-border pt-2.5">
                  <dt className="text-muted">Avg Monthly Expense</dt>
                  <dd className="font-semibold text-primary">
                    {formatRupees(incomeAndExpense.averageMonthlyExpense)}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="rounded-3xl border border-border bg-surface p-5 shadow-xs">
              <h3 className="mb-3 font-semibold">Savings Rate Trend</h3>
              <TrendLineChart
                ariaLabel="Monthly savings rate trend"
                valueKind="percent"
                series={[{ name: "Savings Rate (%)", color: "#667236" }]}
                data={incomeAndExpense.monthlySeries.map((m) => ({
                  label: m.label,
                  values: [m.savingsRate],
                }))}
              />
            </div>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          <div className="rounded-3xl border border-border bg-surface p-5 shadow-xs">
            <h3 className="mb-4 font-semibold">Expense Category Breakdown</h3>
            <DonutBreakdownChart
              items={incomeAndExpense.expenseCategories}
              total={summary.totalExpenses}
              centerLabel="Expenses"
              emptyMessage="No expenses recorded in this period."
            />
          </div>

          <div className="rounded-3xl border border-border bg-surface p-5 shadow-xs">
            <h3 className="mb-4 font-semibold">Income Sources Breakdown</h3>
            <DonutBreakdownChart
              items={incomeAndExpense.incomeSources}
              total={summary.totalIncome}
              centerLabel="Income"
              emptyMessage="No income recorded in this period."
            />
          </div>

          <div className="rounded-3xl border border-border bg-surface p-5 shadow-xs">
            <h3 className="mb-4 font-semibold">Monthly Net Savings Trend</h3>
            <TrendLineChart
              ariaLabel="Monthly net savings trend"
              series={[{ name: "Net Savings", color: "#58a58a" }]}
              data={incomeAndExpense.monthlySeries.map((m) => ({
                label: m.label,
                values: [toNum(m.netSavings)],
              }))}
            />
          </div>
        </div>
      </section>
      )}

      {/* 7. Net Worth Analysis */}
      {showSection("net_worth") && (
      <section aria-labelledby="net-worth-heading" className="space-y-4">
        <SectionHeader
          id="net-worth-heading"
          eyebrow="Balance Sheet"
          title="Net Worth Analysis"
          subtitle="Assets (liquid cash, savings, receivables, unprized chitty) minus loan liabilities"
        />

        <div className="grid gap-4 lg:grid-cols-3">
          <div className="space-y-4 rounded-3xl border border-border bg-surface p-5 shadow-xs">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-background p-3.5">
                <p className="text-xs text-muted">Total Assets</p>
                <p className="mt-1 text-lg font-bold text-emerald-700 dark:text-emerald-400">
                  {formatRupees(netWorth.totalAssets)}
                </p>
              </div>
              <div className="rounded-2xl bg-background p-3.5">
                <p className="text-xs text-muted">Total Liabilities</p>
                <p className="mt-1 text-lg font-bold text-rose-700 dark:text-rose-400">
                  {formatRupees(netWorth.totalLiabilities)}
                </p>
              </div>
            </div>

            <div className="space-y-2 border-t border-border pt-3 text-sm">
              <p className="text-xs font-semibold tracking-wider text-muted uppercase">
                Asset Breakdown
              </p>
              {netWorth.assetBreakdown.map((item) => (
                <div key={item.label} className="flex justify-between gap-2">
                  <span className="text-muted">{item.label}</span>
                  <span className="font-medium">{formatRupees(item.amount)}</span>
                </div>
              ))}
            </div>

            <div className="space-y-2 border-t border-border pt-3 text-sm">
              <p className="text-xs font-semibold tracking-wider text-muted uppercase">
                Liability Breakdown
              </p>
              {netWorth.liabilityBreakdown.map((item) => (
                <div key={item.label} className="flex justify-between gap-2">
                  <span className="text-muted">{item.label}</span>
                  <span className="font-medium text-rose-700 dark:text-rose-400">
                    {formatRupees(item.amount)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-border bg-surface p-5 shadow-xs lg:col-span-2">
            <h3 className="mb-4 font-semibold">Net Worth Trend (Assets vs Liabilities)</h3>
            <TrendLineChart
              ariaLabel="Net worth trend over time"
              series={[
                { name: "Net Worth", color: "#667236" },
                { name: "Assets", color: "#58a58a" },
                { name: "Liabilities", color: "#d96b52" },
              ]}
              data={netWorth.trend.map((pt) => ({
                label: pt.label,
                values: [toNum(pt.netWorth), toNum(pt.assets), toNum(pt.liabilities)],
              }))}
            />
          </div>
        </div>
      </section>
      )}

      {/* 3. Loan & Debt Analytics */}
      {showSection("loans") && (
      <section aria-labelledby="loans-heading" className="space-y-4">
        <SectionHeader
          id="loans-heading"
          eyebrow="Borrowing"
          title="Loan & Debt Analytics"
          subtitle="Principal vs interest breakdown, debt reduction progress, and repayment ledger"
        />

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <MiniStat label="Total Borrowed" value={formatRupees(loans.totalBorrowed)} />
          <MiniStat label="Principal Repaid" value={formatRupees(loans.totalPrincipalRepaid)} />
          <MiniStat label="Outstanding Principal" value={formatRupees(loans.outstandingPrincipal)} />
          <MiniStat label="Total Interest Paid" value={formatRupees(loans.totalInterestPaid)} />
          <MiniStat label="Total Monthly EMI" value={formatRupees(loans.totalMonthlyEmi)} />
          <MiniStat label="Active Loans" value={String(loans.activeLoanCount)} />
          <MiniStat
            label="Avg Remaining Tenure"
            value={
              loans.averageRemainingTenure !== null
                ? `${loans.averageRemainingTenure} mos`
                : "—"
            }
          />
          <MiniStat
            label="Est. Debt-Free Date"
            value={loans.estimatedDebtFreeDate ?? "Debt Free"}
          />
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-3xl border border-border bg-surface p-5 shadow-xs">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-semibold">Loan-wise Outstanding Balance</h3>
              <span className="text-xs font-medium text-muted">
                {debtRepaidPct.toFixed(1)}% repaid overall
              </span>
            </div>
            <div className="mb-5">
              <ProgressMeter
                label="Overall Debt Reduction"
                valueLabel={`${formatRupees(loans.totalPrincipalRepaid)} / ${formatRupees(loans.totalBorrowed)}`}
                percentage={debtRepaidPct}
              />
            </div>
            <HorizontalComparisonBars
              items={loans.items.map((l) => ({
                id: l.id,
                label: l.lenderName,
                sublabel: `${l.status} · EMI ${formatRupees(l.emiAmount)}`,
                amount: l.outstandingBalance,
                color: l.status === "Active" ? "#d96b52" : "#58a58a",
              }))}
              emptyMessage="No loans recorded."
            />
          </div>

          <div className="rounded-3xl border border-border bg-surface p-5 shadow-xs">
            <h3 className="mb-4 font-semibold">Debt Reduction &amp; Principal vs Interest</h3>
            <div className="mb-4 grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-2xl bg-background p-3">
                <p className="text-xs text-muted">Principal Paid</p>
                <p className="mt-1 font-bold text-primary">
                  {formatRupees(loans.totalPrincipalRepaid)}
                </p>
              </div>
              <div className="rounded-2xl bg-background p-3">
                <p className="text-xs text-muted">Interest Paid</p>
                <p className="mt-1 font-bold text-[#d18c32]">
                  {formatRupees(loans.totalInterestPaid)}
                </p>
              </div>
            </div>
            <TrendLineChart
              ariaLabel="Debt reduction progress chart"
              series={[
                { name: "Remaining Principal", color: "#d96b52" },
                { name: "Cumulative Principal Repaid", color: "#667236" },
              ]}
              data={loans.debtReductionSeries.map((d) => ({
                label: d.label,
                values: [toNum(d.remainingPrincipal), toNum(d.cumulativePrincipalPaid)],
              }))}
            />
          </div>
        </div>

        {loans.repaymentHistory.length > 0 && (
          <div className="overflow-hidden rounded-3xl border border-border bg-surface shadow-xs">
            <div className="border-b border-border px-5 py-3.5">
              <h3 className="font-semibold">Loan Repayment History</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="border-b border-border bg-background/60 text-xs text-muted uppercase">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Lender</th>
                    <th className="px-4 py-3 text-right">Total Paid</th>
                    <th className="px-4 py-3 text-right">Principal</th>
                    <th className="px-4 py-3 text-right">Interest</th>
                    <th className="px-4 py-3">Mode</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {loans.repaymentHistory.map((rep) => (
                    <tr key={rep.id}>
                      <td className="whitespace-nowrap px-4 py-3">
                        {formatTransactionDate(rep.paymentDate)}
                      </td>
                      <td className="px-4 py-3 font-medium">{rep.lenderName}</td>
                      <td className="px-4 py-3 text-right font-semibold">
                        {formatRupees(rep.amount)}
                      </td>
                      <td className="px-4 py-3 text-right text-primary">
                        {formatRupees(rep.principalPaid)}
                      </td>
                      <td className="px-4 py-3 text-right text-muted">
                        {formatRupees(rep.interestPaid)}
                      </td>
                      <td className="px-4 py-3 uppercase text-xs text-muted">
                        {rep.paymentMode ?? "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
      )}

      {/* 4. Savings & Chitty Analytics */}
      {showSection("savings_chitty") && (
      <section aria-labelledby="savings-chitty-heading" className="space-y-4">
        <SectionHeader
          id="savings-chitty-heading"
          eyebrow="Reserves & Chitties"
          title="Savings & Chitty Analytics"
          subtitle="Savings account balances, period deposits/withdrawals, and chitty commitments"
        />

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <MiniStat
            label="Total Savings Balance"
            value={formatRupees(savingsAndChitty.totalSavingsBalance)}
          />
          <MiniStat
            label="Period Deposits"
            value={formatRupees(savingsAndChitty.totalDepositsPeriod)}
          />
          <MiniStat
            label="Period Withdrawals"
            value={formatRupees(savingsAndChitty.totalWithdrawalsPeriod)}
          />
          <MiniStat
            label="Active Chitties"
            value={String(savingsAndChitty.activeChittyCount)}
          />
          <MiniStat
            label="Chitty Contributions (Total)"
            value={formatRupees(savingsAndChitty.chittyContributionsTotal)}
          />
          <MiniStat
            label="Chitty Prize Received"
            value={formatRupees(savingsAndChitty.chittyPrizeReceived)}
          />
          <MiniStat
            label="Remaining Chitty Commitment"
            value={formatRupees(savingsAndChitty.remainingChittyCommitment)}
          />
          <MiniStat
            label="Period Chitty Paid"
            value={formatRupees(savingsAndChitty.chittyContributionsPeriod)}
          />
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-3xl border border-border bg-surface p-5 shadow-xs">
            <h3 className="mb-4 font-semibold">Savings Growth Trend</h3>
            <TrendLineChart
              ariaLabel="Savings growth trend"
              series={[{ name: "Savings Balance", color: "#58a58a" }]}
              data={savingsAndChitty.savingsGrowthSeries.map((pt) => ({
                label: pt.label,
                values: [toNum(pt.balance)],
              }))}
            />
          </div>

          <div className="rounded-3xl border border-border bg-surface p-5 shadow-xs">
            <h3 className="mb-4 font-semibold">Account-wise Savings Balance</h3>
            <HorizontalComparisonBars
              items={savingsAndChitty.accounts.map((acc) => ({
                id: acc.id,
                label: acc.accountName,
                sublabel: acc.bankName ?? acc.accountType,
                amount: acc.currentBalance,
                color: "#58a58a",
              }))}
              emptyMessage="No savings accounts found."
            />
          </div>
        </div>

        {savingsAndChitty.chitties.length > 0 && (
          <div className="overflow-hidden rounded-3xl border border-border bg-surface shadow-xs">
            <div className="flex items-center gap-2 border-b border-border px-5 py-3.5">
              <Coins aria-hidden="true" size={16} className="text-primary" />
              <h3 className="font-semibold">Chitty Commitments</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="border-b border-border bg-background/60 text-xs text-muted uppercase">
                  <tr>
                    <th className="px-4 py-3">Chitty</th>
                    <th className="px-4 py-3 text-right">Total Value</th>
                    <th className="px-4 py-3 text-right">Installment</th>
                    <th className="px-4 py-3 text-right">Paid</th>
                    <th className="px-4 py-3 text-right">Remaining</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {savingsAndChitty.chitties.map((c) => (
                    <tr key={c.id}>
                      <td className="px-4 py-3 font-medium">{c.name}</td>
                      <td className="px-4 py-3 text-right">{formatRupees(c.totalAmount)}</td>
                      <td className="px-4 py-3 text-right">
                        {formatRupees(c.monthlyInstallment)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-primary">
                        {formatRupees(c.paidAmount)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {formatRupees(c.remainingCommitment)}
                      </td>
                      <td className="px-4 py-3 capitalize">{c.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
      )}

      {/* 5. Money Lent & Receivables */}
      {showSection("lending") && (
      <section aria-labelledby="lending-heading" className="space-y-4">
        <SectionHeader
          id="lending-heading"
          eyebrow="Receivables"
          title="Money Lent & Receivables"
          subtitle="Amounts lent, repayments received, and person-wise outstanding balances"
        />

        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <MiniStat label="Total Lent" value={formatRupees(lending.totalLent)} />
          <MiniStat label="Total Received" value={formatRupees(lending.totalReceived)} />
          <MiniStat
            label="Outstanding"
            value={formatRupees(lending.outstandingReceivables)}
          />
          <MiniStat label="People" value={String(lending.peopleCount)} />
          <MiniStat label="Pending Accounts" value={String(lending.pendingAccountsCount)} />
          <MiniStat label="Fully Repaid" value={String(lending.fullyRepaidCount)} />
        </div>

        <div className="rounded-3xl border border-border bg-surface p-5 shadow-xs">
          <h3 className="mb-4 font-semibold">Person-wise Outstanding Receivables</h3>
          <HorizontalComparisonBars
            items={lending.personWise.map((p) => ({
              id: p.personId,
              label: p.personName,
              sublabel: `Lent ${formatRupees(p.totalLent)} · Received ${formatRupees(p.totalReceived)}`,
              amount: p.outstanding,
              color: "#d18c32",
            }))}
            emptyMessage="No lending records found."
          />
        </div>
      </section>
      )}

      {/* 6. Insurance Analytics */}
      {showSection("insurance") && (
      <section aria-labelledby="insurance-heading" className="space-y-4">
        <SectionHeader
          id="insurance-heading"
          eyebrow="Protection"
          title="Insurance Analytics"
          subtitle="Active coverage, annualized premium commitments, and upcoming renewals"
        />

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <MiniStat
            label="Active Policies"
            value={String(insurance.activePoliciesCount)}
          />
          <MiniStat
            label="Total Coverage"
            value={formatRupees(insurance.totalCoverageAmount)}
          />
          <MiniStat
            label="Annual Premium"
            value={formatRupees(insurance.annualPremiumCommitment)}
          />
          <MiniStat
            label="Monthly Equivalent"
            value={formatRupees(insurance.monthlyPremiumEquivalent)}
          />
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-3xl border border-border bg-surface p-5 shadow-xs">
            <div className="mb-4 flex items-center gap-2">
              <ShieldCheck aria-hidden="true" size={17} className="text-primary" />
              <h3 className="font-semibold">Policy-wise Annual Premium Breakdown</h3>
            </div>
            <HorizontalComparisonBars
              items={insurance.policies.map((pol) => ({
                id: pol.id,
                label: pol.policyName,
                sublabel: `${pol.companyName} · ${pol.premiumFrequency.replace("_", " ")}`,
                amount: pol.annualEquivalent,
                color: "#56809b",
              }))}
              emptyMessage="No insurance policies recorded."
            />
          </div>

          <div className="rounded-3xl border border-border bg-surface p-5 shadow-xs">
            <h3 className="mb-4 font-semibold">Upcoming Renewals</h3>
            {insurance.upcomingRenewals.length === 0 ? (
              <p className="text-sm text-muted">No upcoming renewal dates recorded.</p>
            ) : (
              <ul className="divide-y divide-border text-sm">
                {insurance.upcomingRenewals.map((pol) => (
                  <li key={pol.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                    <div>
                      <p className="font-medium">{pol.policyName}</p>
                      <p className="text-xs text-muted">
                        {pol.companyName} · {pol.renewalDate ? formatTransactionDate(pol.renewalDate) : "—"}
                      </p>
                    </div>
                    <span className="font-semibold">{formatRupees(pol.premiumAmount)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {insurance.paymentHistory.length > 0 && (
          <div className="overflow-hidden rounded-3xl border border-border bg-surface shadow-xs">
            <div className="border-b border-border px-5 py-3.5">
              <h3 className="font-semibold">Insurance Payment History</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] text-left text-sm">
                <thead className="border-b border-border bg-background/60 text-xs text-muted uppercase">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Policy</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                    <th className="px-4 py-3">Mode</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {insurance.paymentHistory.map((ip) => (
                    <tr key={ip.id}>
                      <td className="whitespace-nowrap px-4 py-3">
                        {formatTransactionDate(ip.paymentDate)}
                      </td>
                      <td className="px-4 py-3 font-medium">{ip.policyName}</td>
                      <td className="px-4 py-3 text-right font-semibold">
                        {formatRupees(ip.amount)}
                      </td>
                      <td className="px-4 py-3 text-xs uppercase text-muted">
                        {ip.paymentMode ?? "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
      )}
    </div>
  );
}

function SectionHeader({
  id,
  eyebrow,
  title,
  subtitle,
}: {
  id: string;
  eyebrow: string;
  title: string;
  subtitle: string;
}) {
  return (
    <div>
      <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">
        {eyebrow}
      </p>
      <h2 id={id} className="mt-1 text-xl font-semibold tracking-tight">
        {title}
      </h2>
      <p className="mt-0.5 text-xs text-muted">{subtitle}</p>
    </div>
  );
}

function KpiCard({
  label,
  value,
  subtext,
  icon,
  tone = "neutral",
}: {
  label: string;
  value: string;
  subtext: string;
  icon: React.ReactNode;
  tone?: "positive" | "negative" | "neutral";
}) {
  const valueClass =
    tone === "positive"
      ? "text-emerald-700 dark:text-emerald-400"
      : tone === "negative"
        ? "text-rose-700 dark:text-rose-400"
        : "text-foreground";

  return (
    <article className="rounded-2xl border border-border bg-surface p-4 shadow-xs sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted">{label}</p>
          <p className={`mt-2 truncate text-xl font-bold tracking-tight sm:text-2xl ${valueClass}`}>
            {value}
          </p>
          <p className="mt-1 truncate text-xs text-muted">{subtext}</p>
        </div>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
          {icon}
        </span>
      </div>
    </article>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <article className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
      <p className="text-xs font-medium text-muted">{label}</p>
      <p className="mt-1.5 text-lg font-semibold tracking-tight">{value}</p>
    </article>
  );
}
