import { Suspense } from "react";
import Link from "next/link";
import { randomUUID } from "node:crypto";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { LoanForm } from "@/components/loans/loan-form";
import { getLoanDetail } from "@/lib/finance/loans";

 type EditLoanPageProps = {
  params: Promise<{ loanId: string }>;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export default function EditLoanPage({ params }: EditLoanPageProps) {
  return (
    <Suspense fallback={<div aria-busy="true" className="rounded-3xl border border-border bg-surface p-8 text-sm text-muted">Loading loan…</div>}>
      <EditLoanContent params={params} />
    </Suspense>
  );
}

async function EditLoanContent({ params }: EditLoanPageProps) {
  const { loanId } = await params;
  if (!UUID.test(loanId)) {
    notFound();
  }

  const loan = await getLoanDetail(loanId);
  if (!loan) {
    notFound();
  }

  await io();

  return (
    <div className="mx-auto w-full max-w-2xl">
      <Link href={`/loans/${loanId}`} className="inline-flex items-center gap-2 text-sm font-medium text-primary underline-offset-4 hover:underline">
        <ArrowLeft aria-hidden="true" size={16} />
        Back to loan
      </Link>
      <section className="mt-5 rounded-3xl border border-border bg-surface p-6 shadow-sm sm:p-8">
        <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">Update borrowing record</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Edit loan</h1>
        <LoanForm
          today={new Date().toISOString().slice(0, 10)}
          clientMutationId={randomUUID()}
          loanId={loan.id}
          initialValues={{
            loanType: loan.loan_type,
            lenderName: loan.lender_name,
            accountNumber: loan.account_number,
            startDate: loan.start_date,
            principalAmount: loan.principal_amount,
            annualInterestRate: loan.annual_interest_rate,
            interestMethod: loan.interest_method,
            emiAmount: loan.emi_amount,
            emiDueDay: loan.emi_due_day,
            totalTenureMonths: loan.total_tenure_months,
            remainingTenureMonths: loan.remaining_tenure_months,
            endDate: loan.end_date,
            processingFees: loan.processing_fees,
            otherCharges: loan.other_charges,
            notes: loan.notes,
          }}
        />
      </section>
    </div>
  );
}
