import { Suspense } from "react";
import { randomUUID } from "node:crypto";
import { io } from "next/cache";
import { EntryPageShell } from "@/components/quick-actions/entry-page-shell";
import { getUserPaymentAccounts } from "@/lib/finance/accounts-server";
import { MoneyLentForm } from "@/components/quick-actions/money-lent-form";

type MoneyLentPageProps = {
  searchParams: Promise<{ saved?: string }>;
};

export default function MoneyLentPage({ searchParams }: MoneyLentPageProps) {
  return (
    <Suspense fallback={<EntryFallback />}>
      <MoneyLentContent searchParams={searchParams} />
    </Suspense>
  );
}

async function MoneyLentContent({ searchParams }: MoneyLentPageProps) {
  const params = await searchParams;
  await io();
  const accounts = await getUserPaymentAccounts();

  return (
    <EntryPageShell
      eyebrow="Lending"
      title="Add money lent"
      description="Record the borrower, amount, and expected return date."
      backHref="/lending"
      backLabel="Back to money lent"
    >
      <MoneyLentForm
        today={new Date().toISOString().slice(0, 10)}
        accounts={accounts}
        clientMutationId={randomUUID()}
        saved={params.saved === "1"}
      />
    </EntryPageShell>
  );
}

function EntryFallback() {
  return <div aria-busy="true" className="rounded-3xl border border-border bg-surface p-8 text-sm text-muted">Loading lending form…</div>;
}
