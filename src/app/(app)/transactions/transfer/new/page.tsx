import { Suspense } from "react";
import { randomUUID } from "node:crypto";
import { io } from "next/cache";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { TransferForm } from "@/components/transactions/transfer-form";
import { getUserPaymentAccounts } from "@/lib/finance/accounts-server";

export default function NewTransferPage() {
  return (
    <Suspense
      fallback={
        <div
          aria-busy="true"
          className="mx-auto w-full max-w-2xl rounded-3xl border border-border bg-surface p-8 text-sm text-muted"
        >
          Loading transfer form…
        </div>
      }
    >
      <NewTransferContent />
    </Suspense>
  );
}

async function NewTransferContent() {
  await io();
  const [today, accounts] = [
    new Date().toISOString().slice(0, 10),
    await getUserPaymentAccounts(),
  ];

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
          Account transfer
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
          Transfer funds
        </h1>
        <p className="mt-2 text-sm leading-6 text-muted">
          Move money between SIB, CANARA, KOTAK, and CASH without affecting your income or expense totals.
        </p>
        <TransferForm today={today} accounts={accounts} clientMutationId={randomUUID()} />
      </section>
    </div>
  );
}
