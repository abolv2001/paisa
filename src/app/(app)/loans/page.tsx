import { Suspense } from "react";
import Link from "next/link";
import { Plus, WalletCards } from "lucide-react";
import { formatRupees, formatTransactionDate } from "@/lib/finance/transactions";
import { moneyToPaise } from "@/lib/finance/money";
import {
  PAYMENT_MODES,
  TRANSACTION_PAYMENT_MODES,
} from "@/lib/finance/categories";
import {
  getLoanDisplayStatus,
  getLoans,
  LOAN_TYPE_LABELS,
} from "@/lib/finance/loans";

function sumAmounts(amounts: Array<string | number>) {
  const total = amounts.reduce((sum, amount) => {
    const paise = moneyToPaise(String(amount));
    if (paise === null) {
      throw new Error("Cannot total an invalid loan amount.");
    }
    return sum + paise;
  }, BigInt("0"));

  return `${total / BigInt("100")}.${(total % BigInt("100"))
    .toString()
    .padStart(2, "0")}`;
}

function sumOutstandingBalances(amounts: Array<string | number>) {
  const total = amounts.reduce((sum, amount) => {
    const value = String(amount);
    if (value.startsWith("-")) {
      return sum;
    }
    const paise = moneyToPaise(value);
    if (paise === null) {
      throw new Error("Cannot total an invalid loan balance.");
    }
    return sum + paise;
  }, BigInt("0"));

  return `${total / BigInt("100")}.${(total % BigInt("100"))
    .toString()
    .padStart(2, "0")}`;
}

function paymentModeLabel(value: string | null) {
  if (!value) {
    return "—";
  }
  if (Object.hasOwn(TRANSACTION_PAYMENT_MODES, value)) {
    return TRANSACTION_PAYMENT_MODES[
      value as keyof typeof TRANSACTION_PAYMENT_MODES
    ];
  }
  if (Object.hasOwn(PAYMENT_MODES, value)) {
    return PAYMENT_MODES[value as keyof typeof PAYMENT_MODES];
  }
  return value;
}

export default function LoansPage() {
  return (
    <Suspense fallback={<LoansFallback />}>
      <LoanList />
    </Suspense>
  );
}

async function LoanList() {
  const loans = await getLoans();
  const totalBorrowed = sumAmounts(
    loans.map((loan) => loan.principal_amount)
  );
  const totalRepaid = sumAmounts(
    loans.map((loan) => loan.repaid_amount)
  );
  const totalOutstanding = sumOutstandingBalances(
    loans.map((loan) => loan.outstanding_balance)
  );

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
        <>
          <section aria-label="Loan totals" className="grid gap-3 sm:grid-cols-3">
            <SummaryCard label="Total borrowed" amount={totalBorrowed} />
            <SummaryCard label="Total repaid" amount={totalRepaid} />
            <SummaryCard label="Current liability" amount={totalOutstanding} />
          </section>
          <p className="-mt-3 text-xs text-muted">
            Total repaid includes interest; pending balance shows principal still outstanding.
          </p>

          <section aria-label="Loan ledger" className="overflow-hidden rounded-3xl border border-border bg-surface">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-left text-sm">
                <thead className="border-b border-border bg-background text-xs text-muted">
                  <tr>
                    <th scope="col" className="px-5 py-3 font-medium">Lender details</th>
                    <th scope="col" className="px-4 py-3 font-medium">Paid via</th>
                    <th scope="col" className="px-4 py-3 font-medium">Borrowed</th>
                    <th scope="col" className="px-4 py-3 font-medium">Total repaid</th>
                    <th scope="col" className="px-4 py-3 font-medium">Pending balance</th>
                    <th scope="col" className="px-4 py-3 font-medium">Start date</th>
                    <th scope="col" className="px-4 py-3 font-medium">Status</th>
                    <th scope="col" className="px-5 py-3 font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {loans.map((loan) => {
                    const status = getLoanDisplayStatus(loan);
                    return (
                      <tr key={loan.id} className="align-middle">
                        <td className="px-5 py-4">
                          <Link href={`/loans/${loan.id}`} className="font-semibold text-foreground hover:text-primary">
                            {loan.lender_name}
                          </Link>
                          <p className="mt-1 text-xs text-muted">{LOAN_TYPE_LABELS[loan.loan_type] ?? "Loan"}</p>
                        </td>
                        <td className="px-4 py-4">{paymentModeLabel(loan.last_payment_mode)}</td>
                        <td className="px-4 py-4 font-medium">{formatRupees(loan.principal_amount)}</td>
                        <td className="px-4 py-4 font-medium text-primary">{formatRupees(loan.repaid_amount)}</td>
                        <td className="px-4 py-4 font-medium">{formatRupees(loan.outstanding_balance)}</td>
                        <td className="px-4 py-4 whitespace-nowrap">{formatTransactionDate(loan.start_date)}</td>
                        <td className="px-4 py-4">
                          <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${status === "Active" ? "bg-primary-soft text-primary" : "bg-background text-muted"}`}>
                            {status}
                          </span>
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3 whitespace-nowrap">
                            <Link href={`/loans/${loan.id}`} className="font-medium text-primary hover:underline">View</Link>
                            {status === "Active" && (
                              <Link href={`/loans/${loan.id}/payments/new`} className="font-medium text-primary hover:underline">Record EMI</Link>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function SummaryCard({ label, amount }: { label: string; amount: string }) {
  return (
    <article className="rounded-2xl border border-border bg-surface p-4 sm:p-5">
      <p className="text-xs font-medium text-muted">{label}</p>
      <p className="mt-2 text-xl font-semibold tracking-tight">{formatRupees(amount)}</p>
    </article>
  );
}

function LoansFallback() {
  return <div aria-busy="true" className="rounded-3xl border border-border bg-surface p-8 text-sm text-muted">Loading your loans…</div>;
}
