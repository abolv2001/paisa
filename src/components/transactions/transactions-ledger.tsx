"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  Calendar,
  Pencil,
  RotateCcw,
  Scale,
  Wallet,
} from "lucide-react";
import {
  PAYMENT_MODES,
  TRANSACTION_PAYMENT_MODES,
} from "@/lib/finance/categories";
import { formatRupees, formatTransactionDate } from "@/lib/finance/format";
import type { TransactionLedgerData } from "@/lib/finance/transactions";

const PAGE_STEP = 50;

const ACCOUNT_BADGE_STYLES: Record<string, string> = {
  cash: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  sib: "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300",
  canara: "border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-300",
  kotak: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
};

function getModeLabel(mode: string | null) {
  if (!mode) {
    return "—";
  }
  const normalized = mode.toLowerCase().trim();
  if (Object.hasOwn(TRANSACTION_PAYMENT_MODES, normalized)) {
    return TRANSACTION_PAYMENT_MODES[
      normalized as keyof typeof TRANSACTION_PAYMENT_MODES
    ];
  }
  if (Object.hasOwn(PAYMENT_MODES, normalized)) {
    return PAYMENT_MODES[normalized as keyof typeof PAYMENT_MODES];
  }
  return mode.toUpperCase();
}

function getModeBadgeClass(mode: string | null) {
  if (!mode) {
    return "border-border bg-background text-muted";
  }
  const normalized = mode.toLowerCase().trim();
  return (
    ACCOUNT_BADGE_STYLES[normalized] ??
    "border-border bg-background text-foreground"
  );
}

export function TransactionsLedger({
  data,
}: {
  data: TransactionLedgerData;
}) {
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [modeFilter, setModeFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [flowFilter, setFlowFilter] = useState("all");
  const [visibleCount, setVisibleCount] = useState(PAGE_STEP);

  const hasActiveFilters =
    dateFrom !== "" ||
    dateTo !== "" ||
    modeFilter !== "all" ||
    categoryFilter !== "all" ||
    flowFilter !== "all";

  const filteredEntries = useMemo(() => {
    return data.entries.filter((entry) => {
      if (dateFrom && entry.date < dateFrom) {
        return false;
      }
      if (dateTo && entry.date > dateTo) {
        return false;
      }
      if (flowFilter !== "all" && entry.flow !== flowFilter) {
        return false;
      }
      if (categoryFilter !== "all" && entry.category !== categoryFilter) {
        return false;
      }
      if (modeFilter !== "all") {
        if (entry.flow === "transfer") {
          if (entry.fromMode !== modeFilter && entry.toMode !== modeFilter) {
            return false;
          }
        } else if (entry.mode !== modeFilter) {
          return false;
        }
      }
      return true;
    });
  }, [data.entries, dateFrom, dateTo, flowFilter, categoryFilter, modeFilter]);

  const visibleEntries = filteredEntries.slice(0, visibleCount);
  const isSurplus = !data.netBalance.startsWith("-");

  function handleResetFilters() {
    setDateFrom("");
    setDateTo("");
    setModeFilter("all");
    setCategoryFilter("all");
    setFlowFilter("all");
    setVisibleCount(PAGE_STEP);
  }

  return (
    <div className="space-y-5">
      {/* Top Summary Cards: Total Income, Total Expenses, Balance */}
      <section
        aria-label="Financial summary"
        className="grid gap-4 sm:grid-cols-3"
      >
        <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold tracking-wider text-emerald-700 uppercase dark:text-emerald-400">
                Total Income
              </p>
              <p className="mt-2 text-2xl font-bold tracking-tight text-emerald-700 sm:text-3xl dark:text-emerald-400">
                {formatRupees(data.totalIncome)}
              </p>
              <p className="mt-1.5 text-xs text-muted">
                All recorded credits
              </p>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-700 dark:text-emerald-400">
              <ArrowDownLeft aria-hidden="true" size={20} />
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold tracking-wider text-rose-700 uppercase dark:text-rose-400">
                Total Expenses
              </p>
              <p className="mt-2 text-2xl font-bold tracking-tight text-rose-700 sm:text-3xl dark:text-rose-400">
                {formatRupees(data.totalExpenses)}
              </p>
              <p className="mt-1.5 text-xs text-muted">
                All recorded debits
              </p>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-500/12 text-rose-700 dark:text-rose-400">
              <ArrowUpRight aria-hidden="true" size={20} />
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold tracking-wider text-primary uppercase">
                Balance
              </p>
              <p
                className={`mt-2 text-2xl font-bold tracking-tight sm:text-3xl ${
                  isSurplus
                    ? "text-emerald-700 dark:text-emerald-400"
                    : "text-rose-700 dark:text-rose-400"
                }`}
              >
                {formatRupees(data.netBalance)}
              </p>
              <span
                className={`mt-2 inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  isSurplus
                    ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                    : "bg-rose-500/12 text-rose-700 dark:text-rose-300"
                }`}
              >
                {isSurplus ? "Net Surplus" : "Net Deficit"}
              </span>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
              <Scale aria-hidden="true" size={20} />
            </span>
          </div>
        </div>
      </section>

      {/* Account Balances Strip */}
      <section
        aria-label="Account balances"
        className="flex flex-col gap-3 rounded-2xl border border-border bg-surface px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex items-center gap-2 text-sm font-medium text-muted">
          <Wallet aria-hidden="true" size={17} className="text-primary" />
          <span>Account Balances:</span>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {data.accountBalances.map((account) => (
            <div
              key={account.mode}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold sm:text-sm ${
                ACCOUNT_BADGE_STYLES[account.mode] ??
                "border-border bg-background text-foreground"
              }`}
            >
              <span>{account.label}:</span>
              <span className="font-bold">{formatRupees(account.balance)}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Filter Bar */}
      <section
        aria-label="Filter transactions"
        className="rounded-2xl border border-border bg-surface p-4 sm:p-5"
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="space-y-1">
            <label
              htmlFor="filter-date-from"
              className="flex items-center gap-1.5 text-xs font-medium text-muted"
            >
              <Calendar aria-hidden="true" size={13} />
              From date
            </label>
            <input
              id="filter-date-from"
              type="date"
              value={dateFrom}
              onChange={(event) => {
                setDateFrom(event.target.value);
                setVisibleCount(PAGE_STEP);
              }}
              className="min-h-10 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground outline-none transition focus-visible:border-primary"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="filter-date-to"
              className="flex items-center gap-1.5 text-xs font-medium text-muted"
            >
              <Calendar aria-hidden="true" size={13} />
              To date
            </label>
            <input
              id="filter-date-to"
              type="date"
              value={dateTo}
              onChange={(event) => {
                setDateTo(event.target.value);
                setVisibleCount(PAGE_STEP);
              }}
              className="min-h-10 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground outline-none transition focus-visible:border-primary"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="filter-mode"
              className="block text-xs font-medium text-muted"
            >
              Mode
            </label>
            <select
              id="filter-mode"
              value={modeFilter}
              onChange={(event) => {
                setModeFilter(event.target.value);
                setVisibleCount(PAGE_STEP);
              }}
              className="min-h-10 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground outline-none transition focus-visible:border-primary"
            >
              <option value="all">All Modes</option>
              {Object.entries(TRANSACTION_PAYMENT_MODES).map(
                ([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                )
              )}
            </select>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="filter-category"
              className="block text-xs font-medium text-muted"
            >
              Category
            </label>
            <select
              id="filter-category"
              value={categoryFilter}
              onChange={(event) => {
                setCategoryFilter(event.target.value);
                setVisibleCount(PAGE_STEP);
              }}
              className="min-h-10 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground outline-none transition focus-visible:border-primary"
            >
              <option value="all">All Categories</option>
              {data.categories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="filter-flow"
              className="block text-xs font-medium text-muted"
            >
              Flow
            </label>
            <select
              id="filter-flow"
              value={flowFilter}
              onChange={(event) => {
                setFlowFilter(event.target.value);
                setVisibleCount(PAGE_STEP);
              }}
              className="min-h-10 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground outline-none transition focus-visible:border-primary"
            >
              <option value="all">All Flows</option>
              <option value="credit">Credit (Income)</option>
              <option value="debit">Debit (Expense)</option>
              <option value="transfer">Transfer</option>
            </select>
          </div>

          <div className="flex items-end">
            <button
              type="button"
              onClick={handleResetFilters}
              disabled={!hasActiveFilters}
              className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-border px-3 text-sm font-medium transition hover:bg-primary-soft disabled:cursor-not-allowed disabled:opacity-45"
            >
              <RotateCcw aria-hidden="true" size={15} />
              Reset
            </button>
          </div>
        </div>
      </section>

      {/* Transaction History Table */}
      <section
        aria-label="Transaction history"
        className="overflow-hidden rounded-2xl border border-border bg-surface shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-base font-semibold">Transaction History</h2>
            <span className="inline-flex items-center rounded-full bg-primary-soft px-2.5 py-0.5 text-xs font-semibold text-primary">
              {hasActiveFilters
                ? `${filteredEntries.length} of ${data.entries.length} Transactions`
                : `${data.entries.length} Transactions`}
            </span>
          </div>
          {hasActiveFilters && (
            <p className="text-xs text-muted">Filtered view active</p>
          )}
        </div>

        {filteredEntries.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="font-medium">
              {data.entries.length === 0
                ? "No transactions yet"
                : "No matching transactions"}
            </p>
            <p className="mt-2 text-sm text-muted">
              {data.entries.length === 0
                ? "Add an income, expense, or account transfer to start your history."
                : "Try adjusting your date range, mode, category, or flow filters."}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="mt-4 inline-flex min-h-10 items-center justify-center rounded-xl border border-border px-4 text-sm font-medium transition hover:bg-primary-soft"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border bg-background/60 text-xs font-semibold tracking-wider text-muted uppercase">
                    <th scope="col" className="w-12 px-4 py-3.5">
                      #
                    </th>
                    <th scope="col" className="px-4 py-3.5">
                      Date
                    </th>
                    <th scope="col" className="px-4 py-3.5">
                      Flow
                    </th>
                    <th scope="col" className="px-4 py-3.5">
                      Category
                    </th>
                    <th scope="col" className="px-4 py-3.5 text-right">
                      Amount
                    </th>
                    <th scope="col" className="px-4 py-3.5">
                      Mode
                    </th>
                    <th scope="col" className="w-20 px-4 py-3.5 text-right">
                      Edit
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {visibleEntries.map((entry, index) => {
                    const isCredit = entry.flow === "credit";
                    const isDebit = entry.flow === "debit";
                    const isTransfer = entry.flow === "transfer";

                    return (
                      <tr
                        key={entry.id}
                        className="transition hover:bg-primary-soft/25"
                      >
                        <td className="px-4 py-3.5 text-xs font-medium text-muted">
                          {index + 1}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 font-medium">
                          {formatTransactionDate(entry.date)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5">
                          {isCredit && (
                            <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/12 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                              <ArrowDownLeft aria-hidden="true" size={13} />
                              CREDIT
                            </span>
                          )}
                          {isDebit && (
                            <span className="inline-flex items-center gap-1 rounded-lg bg-rose-500/12 px-2.5 py-1 text-xs font-semibold text-rose-700 dark:text-rose-300">
                              <ArrowUpRight aria-hidden="true" size={13} />
                              DEBIT
                            </span>
                          )}
                          {isTransfer && (
                            <span className="inline-flex items-center gap-1 rounded-lg bg-sky-500/12 px-2.5 py-1 text-xs font-semibold text-sky-700 dark:text-sky-300">
                              <ArrowLeftRight aria-hidden="true" size={13} />
                              TRANSFER
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-medium text-foreground">
                            {entry.category}
                          </p>
                          {entry.description &&
                            entry.description !== entry.category && (
                              <p className="mt-0.5 line-clamp-1 text-xs text-muted">
                                {entry.description}
                              </p>
                            )}
                        </td>
                        <td
                          className={`whitespace-nowrap px-4 py-3.5 text-right font-semibold ${
                            isCredit
                              ? "text-emerald-700 dark:text-emerald-400"
                              : isDebit
                                ? "text-rose-700 dark:text-rose-400"
                                : "text-sky-700 dark:text-sky-400"
                          }`}
                        >
                          {isCredit ? "+" : isDebit ? "−" : "⇄ "}
                          {formatRupees(entry.amount)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5">
                          {isTransfer ? (
                            <div className="inline-flex items-center gap-1.5">
                              <span
                                className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold ${getModeBadgeClass(
                                  entry.fromMode
                                )}`}
                              >
                                {getModeLabel(entry.fromMode)}
                              </span>
                              <ArrowRight
                                aria-hidden="true"
                                size={13}
                                className="text-muted"
                              />
                              <span
                                className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold ${getModeBadgeClass(
                                  entry.toMode
                                )}`}
                              >
                                {getModeLabel(entry.toMode)}
                              </span>
                            </div>
                          ) : (
                            <span
                              className={`inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold ${getModeBadgeClass(
                                entry.mode
                              )}`}
                            >
                              {getModeLabel(entry.mode)}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <Link
                            href={entry.editHref}
                            aria-label={`Edit ${entry.description}`}
                            title="Edit"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-muted transition hover:bg-primary-soft hover:text-primary"
                          >
                            <Pencil aria-hidden="true" size={14} />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {filteredEntries.length > visibleCount && (
              <div className="flex justify-center border-t border-border px-5 py-4">
                <button
                  type="button"
                  onClick={() => setVisibleCount((count) => count + PAGE_STEP)}
                  className="inline-flex min-h-10 items-center justify-center rounded-xl border border-border px-5 text-sm font-medium transition hover:bg-primary-soft"
                >
                  Show more ({filteredEntries.length - visibleCount} remaining)
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
