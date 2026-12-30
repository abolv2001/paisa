import { Suspense } from "react";
import { randomUUID } from "node:crypto";
import { io } from "next/cache";
import { CreditRepaymentForm } from "@/components/credit/credit-repayment-form";
import { EntryPageShell } from "@/components/quick-actions/entry-page-shell";
import { getUserPaymentAccounts } from "@/lib/finance/accounts-server";
import { getMoneyCreditLedger } from "@/lib/finance/credit";
import { formatRupees } from "@/lib/finance/format";

type CreditRepaymentPageProps = {
  params: Promise<{ creditId: string }>;
};

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function CreditRepaymentPage({
  params,
}: CreditRepaymentPageProps) {
  return (
    <Suspense
      fallback={
        <div
          aria-busy="true"
          className="rounded-3xl border border-border bg-surface p-8 text-sm text-muted"
        >
          Loading return form…
        </div>
      }
    >
      <CreditRepaymentContent params={params} />
    </Suspense>
  );
}

async function CreditRepaymentContent({ params }: CreditRepaymentPageProps) {
  await io();
  const { creditId } = await params;

  if (!UUID.test(creditId)) {
    return (
      <EntryPageShell
        eyebrow="Money credit"
        title="Invalid credit record"
        description="The credit record ID in this link is not valid."
        backHref="/credit"
        backLabel="Back to Money Credit"
      >
        <p className="mt-6 text-sm text-muted">
          Please go back and select a record again.
        </p>
      </EntryPageShell>
    );
  }

  const [ledger, accounts] = await Promise.all([
    getMoneyCreditLedger(),
    getUserPaymentAccounts(),
  ]);
  const record = ledger.items.find((item) => item.id === creditId);

  if (!record) {
    return (
      <EntryPageShell
        eyebrow="Money credit"
        title="Credit record not found"
        description="This credit record could not be found."
        backHref="/credit"
        backLabel="Back to Money Credit"
      >
        <p className="mt-6 text-sm text-muted">
          It may have been deleted or belongs to another account.
        </p>
      </EntryPageShell>
    );
  }

  const hasRemaining = record.remainingAmount !== "0.00";

  return (
    <EntryPageShell
      eyebrow="Money credit"
      title={
        hasRemaining
          ? `Return credit to ${record.personName}`
          : "Credit fully returned"
      }
      description={
        hasRemaining
          ? `Remaining amount: ${formatRupees(record.remainingAmount)}.`
          : `You have returned the full amount to ${record.personName}.`
      }
      backHref="/credit"
      backLabel="Back to Money Credit"
    >
      {hasRemaining ? (
        <CreditRepaymentForm
          creditId={record.id}
          remainingAmount={formatRupees(record.remainingAmount)}
          today={new Date().toISOString().slice(0, 10)}
          accounts={accounts}
          clientMutationId={randomUUID()}
        />
      ) : (
        <p
          role="status"
          className="mt-6 rounded-xl border border-primary/30 bg-primary-soft px-4 py-3 text-sm text-primary"
        >
          No remaining balance for this credit record.
        </p>
      )}
    </EntryPageShell>
  );
}
