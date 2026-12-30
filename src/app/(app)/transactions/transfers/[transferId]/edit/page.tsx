import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { TransferForm } from "@/components/transactions/transfer-form";
import { getUserPaymentAccounts } from "@/lib/finance/accounts-server";
import { getAccountTransfer } from "@/lib/finance/transactions";

type EditTransferPageProps = {
  params: Promise<{ transferId: string }>;
};

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export default function EditTransferPage({ params }: EditTransferPageProps) {
  return (
    <Suspense
      fallback={
        <div
          aria-busy="true"
          className="rounded-3xl border border-border bg-surface p-8 text-sm text-muted"
        >
          Loading transfer…
        </div>
      }
    >
      <EditTransferContent params={params} />
    </Suspense>
  );
}

async function EditTransferContent({ params }: EditTransferPageProps) {
  const { transferId } = await params;
  if (!UUID.test(transferId)) {
    notFound();
  }

  const [transfer, accounts] = await Promise.all([
    getAccountTransfer(transferId),
    getUserPaymentAccounts(),
  ]);
  if (!transfer) {
    notFound();
  }

  const today = new Date().toISOString().slice(0, 10);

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
          Edit transfer
        </h1>
        <TransferForm
          today={today}
          accounts={accounts}
          transferId={transfer.id}
          initialValues={{
            fromMode: transfer.from_mode,
            toMode: transfer.to_mode,
            amount: transfer.amount,
            transferDate: transfer.transfer_date,
            description: transfer.description,
            notes: transfer.notes,
          }}
        />
      </section>
    </div>
  );
}
