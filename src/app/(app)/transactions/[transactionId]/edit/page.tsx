import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { TransactionForm } from "@/components/transactions/transaction-form";
import { getUserPaymentAccounts } from "@/lib/finance/accounts-server";
import { getFinanceTransaction } from "@/lib/finance/transactions";
import { createClient } from "@/lib/supabase/server";

type EditTransactionPageProps = {
  params: Promise<{ transactionId: string }>;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export default function EditTransactionPage({ params }: EditTransactionPageProps) {
  return (
    <Suspense
      fallback={
        <div
          aria-busy="true"
          className="rounded-3xl border border-border bg-surface p-8 text-sm text-muted"
        >
          Loading transaction…
        </div>
      }
    >
      <EditTransactionContent params={params} />
    </Suspense>
  );
}

async function EditTransactionContent({ params }: EditTransactionPageProps) {
  const { transactionId } = await params;
  if (!UUID.test(transactionId)) {
    notFound();
  }

  const [transaction, accounts] = await Promise.all([
    getFinanceTransaction(transactionId),
    getUserPaymentAccounts(),
  ]);
  if (!transaction) {
    notFound();
  }

  const supabase = await createClient();
  const { data: categories, error } = await supabase
    .from("finance_categories")
    .select("name")
    .eq("category_type", transaction.transaction_type)
    .is("deleted_at", null)
    .order("name");

  if (error) {
    throw error;
  }

  const today = new Date().toISOString().slice(0, 10);
  const title =
    transaction.transaction_type === "income" ? "Edit income" : "Edit expense";

  return (
    <div className="mx-auto w-full max-w-2xl">
      <Link
        href="/transactions"
        className="inline-flex items-center gap-2 text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        <ArrowLeft aria-hidden="true" size={16} />
        Back to transactions
      </Link>
      <section className="mt-5 rounded-3xl border border-border bg-surface p-6 shadow-sm sm:p-8">
        <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">
          Update record
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
          {title}
        </h1>
        <TransactionForm
          transactionType={transaction.transaction_type}
          categories={categories.map((category) => category.name)}
          today={today}
          accounts={accounts}
          transactionId={transaction.id}
          initialValues={{
            description: transaction.description,
            categoryName: transaction.category_name,
            amount: transaction.amount,
            transactionDate: transaction.transaction_date,
            paymentMode: transaction.payment_mode,
            notes: transaction.notes,
          }}
        />
      </section>
    </div>
  );
}