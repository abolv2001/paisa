import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, Pencil, PiggyBank } from "lucide-react";
import type { RecentActivity } from "@/lib/finance/transactions";
import { formatRupees, formatTransactionDate } from "@/lib/finance/transactions";

export function TransactionList({
  transactions,
}: {
  transactions: RecentActivity[];
}) {
  if (transactions.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border px-5 py-10 text-center">
        <p className="font-medium">No transactions yet</p>
        <p className="mt-2 text-sm text-muted">
          Add an income or expense to start your history.
        </p>
      </div>
    );
  }

  return (
    <ul className="divide-y divide-border">
      {transactions.map((transaction) => {
        const isIncome = transaction.transaction_type === "income";
        const isSavingsDeposit =
          transaction.transaction_type === "savings_deposit";
        const Icon = isIncome
          ? ArrowDownLeft
          : isSavingsDeposit
            ? PiggyBank
            : ArrowUpRight;
        const typeLabel = {
          income: "Income",
          expense: "Expense",
          savings_deposit: "Savings deposit",
          money_lent: "Money lent",
        }[transaction.transaction_type];
        const amountPrefix = isIncome
          ? "+"
          : transaction.transaction_type === "expense" ||
              transaction.transaction_type === "money_lent"
            ? "−"
            : "";

        return (
          <li
            key={transaction.id}
            className="flex items-center justify-between gap-4 py-4 first:pt-0 last:pb-0"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
                <Icon aria-hidden="true" size={19} />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{transaction.description}</p>
                <p className="mt-1 truncate text-xs text-muted">
                  {typeLabel} · {formatTransactionDate(transaction.transaction_date)}
                  {transaction.category_name && ` · ${transaction.category_name}`}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <p
                className={`text-sm font-semibold ${
                  isIncome ? "text-primary" : "text-foreground"
                }`}
              >
                {amountPrefix}
                {formatRupees(transaction.amount)}
              </p>
              <Link
                href={`/transactions/${transaction.id}/edit`}
                aria-label={`Edit ${transaction.description}`}
                title="Edit transaction"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border text-muted transition hover:bg-primary-soft hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <Pencil aria-hidden="true" size={16} />
              </Link>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
