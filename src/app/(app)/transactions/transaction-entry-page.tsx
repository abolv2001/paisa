import { randomUUID } from "node:crypto";
import Link from "next/link";
import { TransactionForm } from "@/components/transactions/transaction-form";
import { getUserPaymentAccounts } from "@/lib/finance/accounts-server";
import type { FinanceTransactionType } from "@/lib/finance/categories";
import { createClient } from "@/lib/supabase/server";

export async function TransactionEntryPage({
  transactionType,
}: {
  transactionType: FinanceTransactionType;
}) {
  const supabase = await createClient();
  const [accounts, { data: categories, error }] = await Promise.all([
    getUserPaymentAccounts(),
    supabase
      .from("finance_categories")
      .select("name")
      .eq("category_type", transactionType)
      .is("deleted_at", null)
      .order("name"),
  ]);

  if (error) {
    throw error;
  }

  const today = new Date().toISOString().slice(0, 10);
  const title = transactionType === "income" ? "Add income" : "Add expense";

  return (
    <div className="mx-auto w-full max-w-2xl">
      <Link
        href="/transactions"
        className="text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        Back to transactions
      </Link>
      <section className="mt-5 rounded-3xl border border-border bg-surface p-6 shadow-sm sm:p-8">
        <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">
          Quick entry
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
          {title}
        </h1>
        <p className="mt-2 text-sm leading-6 text-muted">
          Only details you enter here will be saved to your account.
        </p>
        <TransactionForm
          transactionType={transactionType}
          categories={categories.map((category) => category.name)}
          today={today}
          accounts={accounts}
          clientMutationId={randomUUID()}
        />
      </section>
    </div>
  );
}
