import { randomUUID } from "node:crypto";
import { Suspense } from "react";
import { io } from "next/cache";
import Link from "next/link";
import { LoanForm } from "@/components/loans/loan-form";

export default function NewLoanPage() {
  return (
    <div className="mx-auto w-full max-w-3xl">
      <Link href="/loans" className="text-sm font-medium text-primary underline-offset-4 hover:underline">
        Back to loans
      </Link>
      <section className="mt-5 rounded-3xl border border-border bg-surface p-6 shadow-sm sm:p-8">
        <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">Loan details</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Add a loan</h1>
        <p className="mt-2 text-sm leading-6 text-muted">
          Enter the figures from your lender. EMI is estimated only when you leave its amount blank.
        </p>
        <Suspense fallback={<div aria-busy="true" className="mt-7 text-sm text-muted">Preparing the loan form…</div>}>
          <LoanFormForToday />
        </Suspense>
      </section>
    </div>
  );
}

async function LoanFormForToday() {
  await io();
  return (
    <LoanForm
      today={new Date().toISOString().slice(0, 10)}
      clientMutationId={randomUUID()}
    />
  );
}
