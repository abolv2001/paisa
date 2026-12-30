"use client";

import Link from "next/link";
import { useActionState } from "react";
import { createLoanPaymentAction, type LoanFormState } from "@/app/actions/loans";
import {
  DEFAULT_PAYMENT_ACCOUNTS,
  type PaymentAccountOption,
} from "@/lib/finance/accounts";

const initialState: LoanFormState = {};
const fieldClass =
  "w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground outline-none transition focus-visible:border-primary";

export function LoanPaymentForm({
  loanId,
  today,
  accounts = DEFAULT_PAYMENT_ACCOUNTS,
  clientMutationId,
  emiAmount,
}: {
  loanId: string;
  today: string;
  accounts?: PaymentAccountOption[];
  clientMutationId: string;
  emiAmount: string | number;
}) {
  const action = createLoanPaymentAction.bind(null, loanId);
  const [state, formAction, isPending] = useActionState(action, initialState);

  return (
    <form action={formAction} className="mt-7 space-y-5">
      <input type="hidden" name="clientMutationId" value={clientMutationId} />
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="payment-amount" className="text-sm font-medium">Repayment amount (₹)</label>
          <input id="payment-amount" name="amount" type="text" inputMode="decimal" required maxLength={16} defaultValue={String(emiAmount)} className={fieldClass} />
        </div>
        <div className="space-y-2">
          <label htmlFor="payment-date" className="text-sm font-medium">Payment date</label>
          <input id="payment-date" name="paymentDate" type="date" required defaultValue={today} className={fieldClass} />
        </div>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="payment-mode" className="text-sm font-medium">Paid via</label>
          <select id="payment-mode" name="paymentMode" required defaultValue="" className={fieldClass}>
            <option value="" disabled>Choose an account</option>
            {accounts.map((acc) => <option key={acc.id} value={acc.id}>{acc.label}</option>)}
          </select>
        </div>
        <div className="space-y-2">
          <label htmlFor="payment-reference" className="text-sm font-medium">Remarks <span className="text-muted">(optional)</span></label>
          <input id="payment-reference" name="remarks" maxLength={160} autoComplete="off" className={fieldClass} placeholder="e.g. EMI for December" />
        </div>
      </div>
      <p className="text-xs leading-5 text-muted">
        The saved EMI is filled in automatically and can be edited. Principal and interest are calculated from the loan details. This payment will also appear in Transactions under Loan Payment.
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
