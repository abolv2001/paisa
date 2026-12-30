import { Suspense } from "react";
import { randomUUID } from "node:crypto";
import { io } from "next/cache";
import { CreditForm } from "@/components/credit/credit-form";
import { EntryPageShell } from "@/components/quick-actions/entry-page-shell";
import { getUserPaymentAccounts } from "@/lib/finance/accounts-server";
import { getMoneyCreditLedger } from "@/lib/finance/credit";

export default function NewCreditPage() {
  return (
    <Suspense
      fallback={
        <div
          aria-busy="true"
          className="rounded-3xl border border-border bg-surface p-8 text-sm text-muted"
        >
          Loading credit form…
        </div>
      }
    >
      <NewCreditContent />
    </Suspense>
  );
}

async function NewCreditContent() {
  await io();
  const [ledger, accounts] = await Promise.all([
    getMoneyCreditLedger(),
    getUserPaymentAccounts(),
  ]);
  const today = new Date().toISOString().slice(0, 10);

  return (
    <EntryPageShell
      eyebrow="Borrowed funds"
      title="Add money credit"
      description="Record money you borrowed. It will be added as Income to your chosen account."
      backHref="/credit"
      backLabel="Back to Money Credit"
    >
      <CreditForm
        today={today}
        accounts={accounts}
        clientMutationId={randomUUID()}
        currentMonthBorrowed={ledger.currentMonthBorrowed}
      />
    </EntryPageShell>
  );
}
