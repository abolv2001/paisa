import { Suspense } from "react";
import { randomUUID } from "node:crypto";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import { formatRupees } from "@/lib/finance/transactions";
import { getLendingLedger } from "@/lib/finance/managed-ledgers";
import { EntryPageShell } from "@/components/quick-actions/entry-page-shell";
import { LendingRepaymentForm } from "@/components/lending/lending-repayment-form";

type LendingRepaymentPageProps = {
  params: Promise<{ recordId: string }>;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{12}$/i;

export default function LendingRepaymentPage({
  params,
}: LendingRepaymentPageProps) {
  return (
    <Suspense fallback={<div aria-busy="true" className="rounded-3xl border border-border bg-surface p-8 text-sm text-muted">Loading repayment form…</div>}>
      <LendingRepaymentContent params={params} />
    </Suspense>
  );
}

async function LendingRepaymentContent({
  params,
}: LendingRepaymentPageProps) {
  const { recordId } = await params;
  if (!UUID.test(recordId)) {
    notFound();
  }

  await io();
  const records = await getLendingLedger();
  const record = records.find((item) => item.id === recordId);
  if (!record) {
    notFound();
  }
  const hasOutstandingAmount = record.remaining_amount !== "0.00";

  return (
    <EntryPageShell
      eyebrow="Money lent"
      title={
        hasOutstandingAmount
          ? `Record repayment from ${record.person_name}`
          : "Repayment complete"
      }
      description={
        hasOutstandingAmount
          ? `Outstanding amount: ${formatRupees(record.remaining_amount)}.`
          : `${record.person_name} has returned the full amount lent.`
      }
      backHref="/lending"
      backLabel="Back to Money Lent"
    >
      {hasOutstandingAmount ? (
        <LendingRepaymentForm
          lendingRecordId={record.id}
          remainingAmount={formatRupees(record.remaining_amount)}
          today={new Date().toISOString().slice(0, 10)}
          clientMutationId={randomUUID()}
        />
      ) : (
        <p
          role="status"
          className="mt-6 rounded-xl border border-primary/30 bg-primary-soft px-4 py-3 text-sm text-primary"
        >
          No outstanding balance remains for this lending record.
        </p>
      )}
    </EntryPageShell>
  );
}
