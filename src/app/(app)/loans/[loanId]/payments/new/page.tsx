import { Suspense } from "react";
import { randomUUID } from "node:crypto";
import { io } from "next/cache";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LoanPaymentForm } from "@/components/loans/loan-payment-form";
import { getUserPaymentAccounts } from "@/lib/finance/accounts-server";
import { getLoanDetail, getLoanDisplayStatus } from "@/lib/finance/loans";
import { formatRupees } from "@/lib/finance/transactions";

type LoanPaymentPageProps = {
  params: Promise<{ loanId: string }>;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export default function NewLoanPaymentPage({ params }: LoanPaymentPageProps) {
  return (
    <Suspense fallback={<div aria-busy="true" className="rounded-3xl border border-border bg-surface p-8 text-sm text-muted">Loading loan…</div>}>
      <LoanPaymentContent params={params} />
    </Suspense>
  );
}

async function LoanPaymentContent({ params }: LoanPaymentPageProps) {
  const { loanId } = await params;
  if (!UUID.test(loanId)) {
    notFound();
  }

  const [loan, accounts] = await Promise.all([
    getLoanDetail(loanId),
    getUserPaymentAccounts(),
  ]);
  if (!loan) {
    notFound();
  }
  if (getLoanDisplayStatus(loan) === "Closed") {
    return (
      <section className="mx-auto max-w-2xl rounded-3xl border border-border bg-surface p-6 sm:p-8">
        <h1 className="text-2xl font-semibold">This loan is closed</h1>
        <p className="mt-2 text-sm text-muted">No more EMI payments can be added.</p>
        <Link href={`/loans/${loanId}`} className="mt-5 inline-flex min-h-10 items-center text-sm font-semibold text-primary">Back to loan</Link>
      </section>
    );
  }

  await io();
  return (
    <div className="mx-auto w-full max-w-2xl">
      <Link href={`/loans/${loanId}`} className="text-sm font-medium text-primary underline-offset-4 hover:underline">Back to {loan.lender_name}</Link>
      <section className="mt-5 rounded-3xl border border-border bg-surface p-6 shadow-sm sm:p-8">
        <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">EMI entry</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Record a payment</h1>
        <p className="mt-2 text-sm leading-6 text-muted">
          Outstanding balance: <span className="font-semibold text-foreground">{formatRupees(loan.outstanding_balance)}</span>
        </p>
        <LoanPaymentForm
          loanId={loanId}
          today={new Date().toISOString().slice(0, 10)}
          accounts={accounts}
          clientMutationId={randomUUID()}
          emiAmount={loan.emi_amount}
        />
      </section>
    </div>
  );
}
