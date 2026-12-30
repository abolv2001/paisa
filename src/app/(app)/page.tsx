import { Suspense } from "react";
import { io } from "next/cache";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Coins,
  CreditCard,
  HandCoins,
  PiggyBank,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { TransactionList } from "@/components/transactions/transaction-list";
import { getRecentActivities } from "@/lib/finance/transactions";

const quickActions = [
  {
    href: "/transactions/income/new",
    label: "Add Income",
    description: "Record money you received",
    icon: ArrowDownLeft,
  },
  {
    href: "/transactions/expense/new",
    label: "Add Expense",
    description: "Record money you spent",
    icon: ArrowUpRight,
  },
  {
    href: "/loans",
    label: "Add Loan Payment",
    description: "Choose a loan and record its EMI",
    icon: CreditCard,
  },
  {
    href: "/savings/deposit/new",
    label: "Add Savings Deposit",
    description: "Add money to a savings account",
    icon: PiggyBank,
  },
  {
    href: "/lending/new",
    label: "Add Money Lent",
    description: "Record money lent to someone",
    icon: HandCoins,
  },
  {
    href: "/insurance/payments/new",
    label: "Add Insurance Payment",
    description: "Record a policy premium payment",
    icon: ShieldCheck,
  },
  {
    href: "/chitties/payments/new",
    label: "Add Chitty Payment",
    description: "Record a chitty installment",
    icon: Coins,
  },
];

export default function HomePage() {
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
          Record income, expenses, savings, lending, insurance, and chitty activity.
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

      <Suspense
        fallback={
          <div className="h-48 animate-pulse rounded-3xl border border-border bg-surface" />
        }
      >
        <RecentTransactionsSection />
      </Suspense>
    </div>
  );
}

async function RecentTransactionsSection() {
  await io();
  const recentTransactions = await getRecentActivities(5);

  return (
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
  );
}
