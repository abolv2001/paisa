import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Plus } from "lucide-react";
import { formatRupees, formatTransactionDate } from "@/lib/finance/transactions";
import {
  getLoanDetail,
  getLoanDisplayStatus,
  LOAN_TYPE_LABELS,
} from "@/lib/finance/loans";
import {
  PAYMENT_MODES,
  TRANSACTION_PAYMENT_MODES,
} from "@/lib/finance/categories";

type LoanDetailPageProps = {
  params: Promise<{ loanId: string }>;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export default function LoanDetailPage({ params }: LoanDetailPageProps) {
  return (
    <Suspense fallback={<div aria-busy="true" className="rounded-3xl border border-border bg-surface p-8 text-sm text-muted">Loading loan…</div>}>
      <LoanDetailContent params={params} />
    </Suspense>
  );
}

async function LoanDetailContent({ params }: LoanDetailPageProps) {
  const { loanId } = await params;
  if (!UUID.test(loanId)) {
    notFound();
  }

  const loan = await getLoanDetail(loanId);
  if (!loan) {
    notFound();
  }

  const status = getLoanDisplayStatus(loan);

  return (
    <div className="space-y-6">
      <Link href="/loans" className="inline-flex items-center gap-2 text-sm font-medium text-primary underline-offset-4 hover:underline">
        <ArrowLeft aria-hidden="true" size={16} />
        Back to loans
      </Link>

      <section className="rounded-3xl border border-border bg-surface p-5 sm:p-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">
              {LOAN_TYPE_LABELS[loan.loan_type] ?? "Loan"} · {status}
            </p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">{loan.lender_name}</h1>
            <p className="mt-2 text-sm text-muted">
              Started {formatTransactionDate(loan.start_date)} · {loan.total_tenure_months} months
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href={`/loans/${loan.id}/edit`} className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border px-4 text-sm font-semibold transition hover:bg-primary-soft">
              Edit loan
            </Link>
            {status === "Active" && (
              <Link href={`/loans/${loan.id}/payments/new`} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:opacity-90">
                <Plus aria-hidden="true" size={17} />
                Record EMI payment
              </Link>
            )}
          </div>
        </div>

        <dl className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <SummaryItem label="Outstanding balance" value={formatRupees(loan.outstanding_balance)} prominent />
          <SummaryItem label="Monthly EMI" value={formatRupees(loan.emi_amount)} />
          <SummaryItem label="Original principal" value={formatRupees(loan.principal_amount)} />
          <SummaryItem label="Remaining months" value={String(loan.remaining_tenure_months)} />
          <SummaryItem label="Annual interest" value={`${loan.annual_interest_rate ?? "0"}% (${loan.interest_method === "flat" ? "flat" : "reducing balance"})`} />
          <SummaryItem label="EMI due day" value={loan.emi_due_day ? `Day ${loan.emi_due_day}` : "Not set"} />
          <SummaryItem label="End date" value={loan.end_date ? formatTransactionDate(loan.end_date) : "Not set"} />
        </dl>

        {(loan.account_number || Number(loan.processing_fees) > 0 || Number(loan.other_charges) > 0 || loan.notes) && (
          <div className="mt-6 border-t border-border pt-5 text-sm">
            {loan.account_number && <p><span className="text-muted">Account/reference: </span>{loan.account_number}</p>}
            {Number(loan.processing_fees) > 0 && <p className="mt-2"><span className="text-muted">Processing fees: </span>{formatRupees(loan.processing_fees)}</p>}
            {Number(loan.other_charges) > 0 && <p className="mt-2"><span className="text-muted">Other charges: </span>{formatRupees(loan.other_charges)}</p>}
            {loan.notes && <p className="mt-2 whitespace-pre-wrap"><span className="text-muted">Notes: </span>{loan.notes}</p>}
          </div>
        )}
      </section>

      <section aria-labelledby="loan-payments-heading" className="rounded-3xl border border-border bg-surface p-5 sm:p-7">
        <div className="mb-5">
          <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">Loan activity</p>
          <h2 id="loan-payments-heading" className="mt-1 text-lg font-semibold">Payment history</h2>
        </div>
        {loan.payments.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border px-5 py-9 text-center">
            <p className="font-medium">No payments recorded</p>
            <p className="mt-2 text-sm text-muted">EMI payments you add will appear here.</p>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {loan.payments.map((payment) => (
              <li key={payment.id} className="flex flex-col gap-2 py-4 first:pt-0 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-medium">{formatRupees(payment.amount)}</p>
                  <p className="mt-1 text-xs text-muted">
                    {formatTransactionDate(payment.payment_date)}
                    {payment.payment_mode && (
                      <>
                        {" · "}
                        {TRANSACTION_PAYMENT_MODES[
                          payment.payment_mode as keyof typeof TRANSACTION_PAYMENT_MODES
                        ] ??
                          PAYMENT_MODES[
                            payment.payment_mode as keyof typeof PAYMENT_MODES
                          ] ??
                          payment.payment_mode}
                      </>
                    )}
                  </p>
                  {payment.transaction_reference && <p className="mt-1 text-xs text-muted">Remarks: {payment.transaction_reference}</p>}
                </div>
                <span className="self-start rounded-full bg-primary-soft px-3 py-1 text-xs font-medium text-primary sm:self-center">
                  Paid
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function SummaryItem({
  label,
  value,
  prominent = false,
}: {
  label: string;
  value: string;
  prominent?: boolean;
}) {
  return (
    <div className="rounded-2xl bg-background p-4">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className={`mt-1 font-semibold ${prominent ? "text-lg text-primary" : "text-sm"}`}>{value}</dd>
    </div>
  );
}
