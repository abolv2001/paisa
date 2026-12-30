import { Suspense } from "react";
import { io } from "next/cache";
import Link from "next/link";
import { ArrowLeftRight } from "lucide-react";
import { TransactionsLedger } from "@/components/transactions/transactions-ledger";
import { getTransactionLedgerData } from "@/lib/finance/transactions";

export default function TransactionsPage() {
  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">
            Cash flow &amp; ledger
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
            Transactions
          </h1>
          <p className="mt-2 text-sm text-muted">
            Income, expenses, account balances, and internal transfers.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/transactions/income/new"
            className="inline-flex min-h-10 items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
          >
            Add income
          </Link>
          <Link
            href="/transactions/expense/new"
            className="inline-flex min-h-10 items-center justify-center rounded-xl border border-border bg-surface px-4 text-sm font-semibold transition hover:bg-primary-soft"
          >
            Add expense
          </Link>
          <Link
            href="/transactions/transfer/new"
            className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-border bg-surface px-4 text-sm font-semibold transition hover:bg-primary-soft"
          >
            <ArrowLeftRight aria-hidden="true" size={15} />
            Transfer funds
          </Link>
        </div>
      </header>

      <Suspense fallback={<TransactionsLedgerFallback />}>
        <TransactionsLedgerContent />
      </Suspense>
    </div>
  );
}

async function TransactionsLedgerContent() {
  await io();
  const data = await getTransactionLedgerData();
  return <TransactionsLedger data={data} />;
}

function TransactionsLedgerFallback() {
  return (
    <div
      aria-busy="true"
      className="space-y-5"
    >
      <div className="grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((item) => (
          <div
            key={item}
            className="h-28 animate-pulse rounded-2xl border border-border bg-surface"
          />
        ))}
      </div>
      <div className="h-14 animate-pulse rounded-2xl border border-border bg-surface" />
      <div className="h-72 animate-pulse rounded-2xl border border-border bg-surface" />
    </div>
  );
}
