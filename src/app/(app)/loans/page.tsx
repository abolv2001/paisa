import { Suspense } from "react";
import Link from "next/link";
import { Plus, WalletCards } from "lucide-react";
import { formatRupees, formatTransactionDate } from "@/lib/finance/transactions";
import {
  getLoanDisplayStatus,
  getLoans,
  LOAN_TYPE_LABELS,
} from "@/lib/finance/loans";

export default function LoansPage() {
  return (
    <Suspense fallback={<LoansFallback />}>
      <LoanList />
    </Suspense>
  );
}

async function LoanList() {
  const loans = await getLoans();

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">
            Borrowing records
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Loans &amp; EMI</h1>
          <p className="mt-2 text-sm text-muted">
            Track loans, paid principal, and payment history you enter.
          </p>
        </div>
        <Link href="/loans/new" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:opacity-90">
          <Plus aria-hidden="true" size={17} />
          Add loan
        </Link>
      </header>

      {loans.length === 0 ? (
        <section className="rounded-3xl border border-dashed border-border bg-surface px-6 py-12 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-soft text-primary">
            <WalletCards aria-hidden="true" size={23} />
          </span>
          <h2 className="mt-4 font-semibold">No loans recorded</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">
            Add a loan using details from your lender. Nothing is pre-filled with sample financial data.
          </p>
          <Link href="/loans/new" className="mt-5 inline-flex min-h-10 items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground">
            Add your first loan
          </Link>
        </section>
      ) : (
        <section aria-label="Your loans" className="grid gap-4 lg:grid-cols-2">
          {loans.map((loan) => {
            const status = getLoanDisplayStatus(loan);
            return (
              <Link
                key={loan.id}
                href={`/loans/${loan.id}`}
                className="rounded-3xl border border-border bg-surface p-5 transition hover:border-primary/40 sm:p-6"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{loan.lender_name}</p>
                    <p className="mt-1 text-sm text-muted">{LOAN_TYPE_LABELS[loan.loan_type] ?? "Loan"}</p>
                  </div>
                  <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${status === "Active" ? "bg-primary-soft text-primary" : "bg-background text-muted"}`}>
                    {status}
                  </span>
                </div>
                <div className="mt-6 grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-muted">Outstanding</p>
                    <p className="mt-1 font-semibold">{formatRupees(loan.outstanding_balance)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted">Monthly EMI</p>
                    <p className="mt-1 font-semibold">{formatRupees(loan.emi_amount)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted">Original principal</p>
                    <p className="mt-1 text-sm">{formatRupees(loan.principal_amount)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted">Remaining months</p>
                    <p className="mt-1 text-sm">{loan.remaining_tenure_months}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted">Started</p>
                    <p className="mt-1 text-sm">{formatTransactionDate(loan.start_date)}</p>
                  </div>
                </div>
              </Link>
            );
          })}
        </section>
      )}
    </div>
  );
}

function LoansFallback() {
  return <div aria-busy="true" className="rounded-3xl border border-border bg-surface p-8 text-sm text-muted">Loading your loans…</div>;
}
