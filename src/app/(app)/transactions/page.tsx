import Link from "next/link";
import { TransactionList } from "@/components/transactions/transaction-list";
import { getFinanceTransactions } from "@/lib/finance/transactions";

export default async function TransactionsPage() {
  const transactions = await getFinanceTransactions(50);

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">
            Your records
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
            Transactions
          </h1>
          <p className="mt-2 text-sm text-muted">
            Income and expenses you have entered.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/transactions/income/new"
            className="inline-flex min-h-10 items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
          >
            Add income
          </Link>
          <Link
            href="/transactions/expense/new"
            className="inline-flex min-h-10 items-center justify-center rounded-xl border border-border px-4 text-sm font-semibold transition hover:bg-primary-soft"
          >
            Add expense
          </Link>
        </div>
      </header>

      <section
        aria-label="Transaction history"
        className="rounded-3xl border border-border bg-surface p-5 sm:p-7"
      >
        <TransactionList transactions={transactions} />
      </section>
    </div>
  );
}
