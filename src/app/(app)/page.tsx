import { ArrowDownLeft, ArrowUpRight, ArrowRight, CreditCard, Plus } from "lucide-react";
import Link from "next/link";
import { TransactionList } from "@/components/transactions/transaction-list";
import { getFinanceTransactions } from "@/lib/finance/transactions";

const quickActions = [
  {
    href: "/transactions/income/new",
    label: "Add income",
    description: "Record money you received",
    icon: ArrowDownLeft,
  },
  {
    href: "/transactions/expense/new",
    label: "Add expense",
    description: "Record money you spent",
    icon: ArrowUpRight,
  },
  {
    href: "/loans/new",
    label: "Add a loan",
    description: "Save loan details and EMI estimate",
    icon: Plus,
  },
  {
    href: "/loans",
    label: "Record EMI",
    description: "Open a loan to record its payment",
    icon: CreditCard,
  },
];

export default async function HomePage() {
  const recentTransactions = await getFinanceTransactions(5);

  return (
    <div className="space-y-8">
      <header>
        <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">
          Your money, your records
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
          Quick Actions
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-muted sm:text-base">
          Add your income, expenses, loans, and EMI payments. Paiસ only shows
          records you enter—there is no sample financial data.
        </p>
      </header>

      <section aria-label="Quick actions" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {quickActions.map(({ href, label, description, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className="group rounded-3xl border border-border bg-surface p-5 transition hover:border-primary/40 hover:bg-primary-soft/40 sm:p-6"
          >
            <div className="flex items-start justify-between gap-4">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-soft text-primary">
                <Icon aria-hidden="true" size={23} strokeWidth={1.8} />
              </span>
              <ArrowRight
                aria-hidden="true"
                className="text-muted transition group-hover:translate-x-1 group-hover:text-primary"
                size={18}
              />
            </div>
            <h2 className="mt-5 font-semibold">{label}</h2>
            <p className="mt-1 text-sm text-muted">{description}</p>
          </Link>
        ))}
      </section>

      <section
        aria-labelledby="recent-transactions-heading"
        className="rounded-3xl border border-border bg-surface p-5 sm:p-7"
      >
        <div className="mb-5 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">
              Latest entries
            </p>
            <h2
              id="recent-transactions-heading"
              className="mt-1 text-lg font-semibold"
            >
              Recent transactions
            </h2>
          </div>
          {recentTransactions.length > 0 && (
            <Link
              href="/transactions"
              className="text-sm font-semibold text-primary underline-offset-4 hover:underline"
            >
              View all
            </Link>
          )}
        </div>
        <TransactionList transactions={recentTransactions} />
      </section>

    </div>
  );
}
