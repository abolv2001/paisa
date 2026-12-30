import { Suspense } from "react";
import { io } from "next/cache";
import { CreditForm } from "@/components/credit/credit-form";
import { EntryPageShell } from "@/components/quick-actions/entry-page-shell";
import { getUserPaymentAccounts } from "@/lib/finance/accounts-server";
import { getMoneyCreditLedger } from "@/lib/finance/credit";

type EditCreditPageProps = {
  params: Promise<{ creditId: string }>;
};

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function EditCreditPage({ params }: EditCreditPageProps) {
  return (
    <Suspense
      fallback={
        <div
          aria-busy="true"
          className="rounded-3xl border border-border bg-surface p-8 text-sm text-muted"
        >
          Loading credit record…
        </div>
      }
    >
      <EditCreditContent params={params} />
    </Suspense>
  );
}

async function EditCreditContent({ params }: EditCreditPageProps) {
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

  const today = new Date().toISOString().slice(0, 10);

  return (
    <EntryPageShell
      eyebrow="Money credit"
      title={`Edit credit from ${record.personName}`}
      description="Changes will also update the linked Income transaction."
      backHref="/credit"
      backLabel="Back to Money Credit"
    >
      <CreditForm
        today={today}
        accounts={accounts}
        currentMonthBorrowed={ledger.currentMonthBorrowed}
        creditId={record.id}
        initialValues={{
          personName: record.personName,
          amount: record.amount,
          paymentMode: record.paymentMode,
          purpose: record.purpose,
          creditDate: record.creditDate,
          dueDate: record.dueDate,
          notes: record.notes,
        }}
      />
    </EntryPageShell>
  );
}
