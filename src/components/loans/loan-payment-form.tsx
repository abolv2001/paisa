"use client";

import Link from "next/link";
import { useActionState } from "react";
import { createLoanPaymentAction, type LoanFormState } from "@/app/actions/loans";
import { PAYMENT_MODES } from "@/lib/finance/categories";

const initialState: LoanFormState = {};
const fieldClass =
  "w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground outline-none transition focus-visible:border-primary";

export function LoanPaymentForm({
  loanId,
  today,
  clientMutationId,
}: {
  loanId: string;
  today: string;
  clientMutationId: string;
}) {
  const action = createLoanPaymentAction.bind(null, loanId);
  const [state, formAction, isPending] = useActionState(action, initialState);

  return (
    <form action={formAction} className="mt-7 space-y-5">
      <input type="hidden" name="clientMutationId" value={clientMutationId} />
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="payment-amount" className="text-sm font-medium">Total payment (₹)</label>
          <input id="payment-amount" name="amount" inputMode="decimal" required maxLength={16} className={fieldClass} placeholder="25000.00" />
        </div>
        <div className="space-y-2">
          <label htmlFor="principal-paid" className="text-sm font-medium">Principal paid (₹)</label>
          <input id="principal-paid" name="principalPaid" inputMode="decimal" required maxLength={16} className={fieldClass} placeholder="20000.00" />
        </div>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="interest-paid" className="text-sm font-medium">Interest paid (₹)</label>
          <input id="interest-paid" name="interestPaid" inputMode="decimal" required maxLength={16} className={fieldClass} placeholder="5000.00" />
        </div>
        <div className="space-y-2">
          <label htmlFor="payment-date" className="text-sm font-medium">Payment date</label>
          <input id="payment-date" name="paymentDate" type="date" required defaultValue={today} className={fieldClass} />
        </div>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="payment-mode" className="text-sm font-medium">Payment mode</label>
          <select id="payment-mode" name="paymentMode" required defaultValue="upi" className={fieldClass}>
            {Object.entries(PAYMENT_MODES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        <div className="space-y-2">
          <label htmlFor="payment-status" className="text-sm font-medium">Status</label>
          <select id="payment-status" name="paymentStatus" required defaultValue="paid" className={fieldClass}>
            <option value="paid">Paid</option>
            <option value="pending">Pending</option>
            <option value="failed">Failed</option>
          </select>
        </div>
      </div>
      <div className="space-y-2">
        <label htmlFor="payment-reference" className="text-sm font-medium">Transaction reference <span className="text-muted">(optional)</span></label>
        <input id="payment-reference" name="reference" maxLength={160} autoComplete="off" className={fieldClass} />
      </div>
      <p className="text-xs leading-5 text-muted">
        Record the principal and interest split from your lender statement. Only paid principal reduces the outstanding balance.
      </p>
      {state.error && <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">{state.error}</p>}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Link href={`/loans/${loanId}`} className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border px-5 text-sm font-medium transition hover:bg-primary-soft">Cancel</Link>
        <button type="submit" disabled={isPending} className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:cursor-wait disabled:opacity-60">
          {isPending ? "Saving…" : "Save payment"}
        </button>
      </div>
    </form>
  );
}
