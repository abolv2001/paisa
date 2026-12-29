import { Suspense } from "react";
import Link from "next/link";
import { io } from "next/cache";
import { AlertTriangle, Pencil, Plus, WalletCards } from "lucide-react";
import {
  PAYMENT_MODES,
  TRANSACTION_PAYMENT_MODES,
} from "@/lib/finance/categories";
import {
  getMoneyCreditLedger,
  MONTHLY_CREDIT_LIMIT_RUPEES,
} from "@/lib/finance/credit";
import { formatRupees, formatTransactionDate } from "@/lib/finance/format";
import { formatMonthLabel } from "@/lib/finance/report-period";

export default function CreditPage() {
  return (
    <Suspense fallback={<CreditFallback />}>
      <CreditLedger />
    </Suspense>
  );
}

async function CreditLedger() {
  await io();
  const data = await getMoneyCreditLedger();

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">
            Borrowed funds
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
            Money Credit
          </h1>
          <p className="mt-2 text-sm text-muted">
            Track money borrowed each month, credit limits, and repayments.
          </p>
        </div>
        <Link
          href="/credit/new"
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
        >
          <Plus aria-hidden="true" size={17} />
          Add money credit
        </Link>
      </header>

      {data.tableMissing && (
        <div
          role="alert"
          className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-200"
        >
          Run migration{" "}
          <code className="font-mono font-semibold">
            supabase/migrations/20261229154000_money_credit.sql
          </code>{" "}
          in Supabase SQL Editor to enable Money Credit.
        </div>
      )}

      {data.limitExceeded && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-rose-500/40 bg-rose-500/10 px-5 py-4 text-sm text-rose-800 dark:text-rose-200"
        >
          <AlertTriangle aria-hidden="true" size={20} className="mt-0.5 shrink-0" />
          <div>
            <p className="font-semibold">
              Monthly Credit Limit Exceeded ({formatMonthLabel(data.currentMonth)})
            </p>
            <p className="mt-1 text-xs">
              You have borrowed{" "}
              <span className="font-bold">
                {formatRupees(data.currentMonthBorrowed)}
              </span>{" "}
              this month, which is above your monthly limit of{" "}
              <span className="font-bold">
                {formatRupees(MONTHLY_CREDIT_LIMIT_RUPEES)}
              </span>
              .
            </p>
          </div>
        </div>
      )}

      {data.items.length === 0 ? (
        <section className="rounded-3xl border border-dashed border-border bg-surface px-6 py-12 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-soft text-primary">
            <WalletCards aria-hidden="true" size={23} />
          </span>
          <h2 className="mt-4 font-semibold">No money credit records</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">
            Add an entry when you borrow money from someone. It automatically updates your selected account balance.
          </p>
          <Link
            href="/credit/new"
            className="mt-5 inline-flex min-h-10 items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground"
          >
            Add your first credit
          </Link>
        </section>
      ) : (
        <>
          <section
            aria-label="Money credit totals"
            className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
          >
            <SummaryCard
              label={`${formatMonthLabel(data.currentMonth)} Borrowed`}
              amount={data.currentMonthBorrowed}
              sub={`Limit: ${formatRupees(MONTHLY_CREDIT_LIMIT_RUPEES)}`}
              alert={data.limitExceeded}
            />
            <SummaryCard label="Total borrowed" amount={data.totalBorrowed} />
            <SummaryCard label="Total returned" amount={data.totalReturned} />
            <SummaryCard label="Still to return" amount={data.totalRemaining} />
          </section>

          <section
            aria-label="Money credit ledger"
            className="overflow-hidden rounded-3xl border border-border bg-surface"
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1000px] text-left text-sm">
                <thead className="border-b border-border bg-background text-xs text-muted">
                  <tr>
                    <th scope="col" className="px-5 py-3 font-medium">
                      From
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Purpose
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Amount
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Returned
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Remaining
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Borrowed Date
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Return Date
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Account
                    </th>
                    <th scope="col" className="px-5 py-3 font-medium">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {data.items.map((item) => (
                    <tr key={item.id} className="align-middle">
                      <td className="px-5 py-4 font-semibold">
                        {item.personName}
                      </td>
                      <td className="px-4 py-4 text-muted">{item.purpose}</td>
                      <td className="px-4 py-4 font-medium">
                        {formatRupees(item.amount)}
                      </td>
                      <td className="px-4 py-4">
                        {formatRupees(item.paidAmount)}
                      </td>
                      <td className="px-4 py-4 font-medium text-rose-700 dark:text-rose-400">
                        {formatRupees(item.remainingAmount)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-4">
                        {formatTransactionDate(item.creditDate)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-4">
                        {item.dueDate
                          ? formatTransactionDate(item.dueDate)
                          : "—"}
                      </td>
                      <td className="px-4 py-4">
                        {paymentModeLabel(item.paymentMode)}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          {item.remainingAmount === "0.00" ? (
                            <span className="text-xs font-medium text-muted">
                              Fully returned
                            </span>
                          ) : (
                            <Link
                              href={`/credit/${item.id}/repayments/new`}
                              className="inline-flex min-h-9 items-center justify-center whitespace-nowrap rounded-lg border border-border px-3 text-xs font-semibold transition hover:bg-primary-soft"
                            >
                              Record return
                            </Link>
                          )}
                          <Link
                            href={`/credit/${item.id}/edit`}
                            aria-label={`Edit credit from ${item.personName}`}
                            title="Edit"
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border text-muted transition hover:bg-primary-soft hover:text-primary"
                          >
                            <Pencil aria-hidden="true" size={14} />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function paymentModeLabel(value: string) {
  if (Object.hasOwn(TRANSACTION_PAYMENT_MODES, value)) {
    return TRANSACTION_PAYMENT_MODES[
      value as keyof typeof TRANSACTION_PAYMENT_MODES
    ];
  }
  if (Object.hasOwn(PAYMENT_MODES, value)) {
    return PAYMENT_MODES[value as keyof typeof PAYMENT_MODES];
  }
  return value.toUpperCase();
}

function SummaryCard({
  label,
  amount,
  sub,
  alert = false,
}: {
  label: string;
  amount: string;
  sub?: string;
  alert?: boolean;
}) {
  return (
    <article
      className={`rounded-2xl border p-4 sm:p-5 ${
        alert
          ? "border-rose-500/40 bg-rose-500/10"
          : "border-border bg-surface"
      }`}
    >
      <p className="text-xs font-medium text-muted">{label}</p>
      <p
        className={`mt-2 text-xl font-semibold tracking-tight ${
          alert ? "text-rose-700 dark:text-rose-300" : ""
        }`}
      >
        {formatRupees(amount)}
      </p>
      {sub && <p className="mt-1 text-xs text-muted">{sub}</p>}
    </article>
  );
}

function CreditFallback() {
  return (
    <div
      aria-busy="true"
      className="rounded-3xl border border-border bg-surface p-8 text-sm text-muted"
    >
      Loading money credit…
    </div>
  );
}
