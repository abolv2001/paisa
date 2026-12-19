"use client";

import Link from "next/link";
import { useActionState } from "react";
import {
  createLoanAction,
  updateLoanAction,
  type LoanFormState,
} from "@/app/actions/loans";

const initialState: LoanFormState = {};

const loanTypes = [
  ["personal", "Personal"],
  ["vehicle", "Vehicle"],
  ["home", "Home"],
  ["gold", "Gold"],
  ["credit_card", "Credit card"],
  ["friends_family", "Friends or family"],
  ["bank", "Bank"],
  ["other", "Other"],
];

const fieldClass =
  "w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground outline-none transition focus-visible:border-primary";

export function LoanForm({
  today,
  clientMutationId,
  loanId,
  initialValues,
}: {
  today: string;
  clientMutationId: string;
  loanId?: string;
  initialValues?: {
    loanType: string;
    lenderName: string;
    accountNumber: string | null;
    startDate: string;
    principalAmount: string | number;
    annualInterestRate: string | number | null;
    interestMethod: string | null;
    emiAmount: string | number;
    emiDueDay: number | null;
    totalTenureMonths: number;
    remainingTenureMonths?: number;
    endDate: string | null;
    processingFees: string | number;
    otherCharges: string | number;
    notes: string | null;
  };
}) {
  const action = loanId ? updateLoanAction.bind(null, loanId) : createLoanAction;
  const [state, formAction, isPending] = useActionState(action, initialState);

  return (
    <form action={formAction} className="mt-7 space-y-5">
      <input type="hidden" name="clientMutationId" value={clientMutationId} />

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="loan-type" className="text-sm font-medium">Loan type</label>
          <select id="loan-type" name="loanType" required defaultValue={initialValues?.loanType ?? "personal"} className={fieldClass}>
            {loanTypes.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        <div className="space-y-2">
          <label htmlFor="lender-name" className="text-sm font-medium">Lender name</label>
          <input id="lender-name" name="lenderName" required maxLength={160} defaultValue={initialValues?.lenderName} className={fieldClass} placeholder="Bank or lender" />
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="principal" className="text-sm font-medium">Original principal (₹)</label>
          <input id="principal" name="principal" inputMode="decimal" required maxLength={16} defaultValue={initialValues?.principalAmount} className={fieldClass} placeholder="500000.00" />
        </div>
        <div className="space-y-2">
          <label htmlFor="annual-rate" className="text-sm font-medium">Annual interest rate (%)</label>
          <input id="annual-rate" name="annualRate" inputMode="decimal" required defaultValue={initialValues?.annualInterestRate ?? "0"} maxLength={8} className={fieldClass} />
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="interest-method" className="text-sm font-medium">Interest calculation</label>
          <select id="interest-method" name="interestMethod" required defaultValue={initialValues?.interestMethod === "flat" ? "flat" : "reducing_balance"} className={fieldClass}>
            <option value="reducing_balance">Reducing balance</option>
            <option value="flat">Flat rate</option>
          </select>
        </div>
        <div className="space-y-2">
          <label htmlFor="emi-amount" className="text-sm font-medium">Monthly EMI (₹) <span className="text-muted">(optional)</span></label>
          <input id="emi-amount" name="emiAmount" inputMode="decimal" maxLength={16} defaultValue={initialValues?.emiAmount} className={fieldClass} placeholder="Auto-estimate if blank" />
        </div>
      </div>
      <p className="-mt-3 text-xs leading-5 text-muted">
        The estimate uses the selected rate method. Enter your lender&apos;s EMI above if it differs.
      </p>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="tenure" className="text-sm font-medium">Original term (months)</label>
          <input id="tenure" name="tenure" type="number" min={1} max={1200} required defaultValue={initialValues?.totalTenureMonths} className={fieldClass} placeholder="e.g. 60" />
        </div>
        <div className="space-y-2">
          <label htmlFor="remaining-tenure" className="text-sm font-medium">Months remaining <span className="text-muted">(optional)</span></label>
          <input id="remaining-tenure" name="remainingTenure" type="number" min={0} max={1200} defaultValue={initialValues?.remainingTenureMonths} className={fieldClass} placeholder="Defaults to original term" />
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="start-date" className="text-sm font-medium">Loan start date</label>
          <input id="start-date" name="startDate" type="date" required defaultValue={initialValues?.startDate ?? today} className={fieldClass} />
        </div>
        <div className="space-y-2">
          <label htmlFor="due-day" className="text-sm font-medium">EMI due day <span className="text-muted">(optional)</span></label>
          <input id="due-day" name="dueDay" type="number" min={1} max={31} defaultValue={initialValues?.emiDueDay ?? undefined} className={fieldClass} placeholder="1–31" />
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="end-date" className="text-sm font-medium">Expected end date <span className="text-muted">(optional)</span></label>
          <input id="end-date" name="endDate" type="date" defaultValue={initialValues?.endDate ?? undefined} className={fieldClass} />
        </div>
        <div className="space-y-2">
          <label htmlFor="account-number" className="text-sm font-medium">Account/reference <span className="text-muted">(optional)</span></label>
          <input id="account-number" name="accountNumber" maxLength={80} defaultValue={initialValues?.accountNumber ?? ""} className={fieldClass} autoComplete="off" />
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="processing-fees" className="text-sm font-medium">Processing fees (₹) <span className="text-muted">(optional)</span></label>
          <input id="processing-fees" name="processingFees" inputMode="decimal" maxLength={16} defaultValue={initialValues?.processingFees ?? "0.00"} className={fieldClass} placeholder="0.00" />
        </div>
        <div className="space-y-2">
          <label htmlFor="other-charges" className="text-sm font-medium">Other charges (₹) <span className="text-muted">(optional)</span></label>
          <input id="other-charges" name="otherCharges" inputMode="decimal" maxLength={16} defaultValue={initialValues?.otherCharges ?? "0.00"} className={fieldClass} placeholder="0.00" />
        </div>
      </div>

      <div className="space-y-2">
        <label htmlFor="loan-notes" className="text-sm font-medium">Notes <span className="text-muted">(optional)</span></label>
        <textarea id="loan-notes" name="notes" rows={3} maxLength={2000} defaultValue={initialValues?.notes ?? ""} className={`${fieldClass} resize-y`} />
      </div>

      {state.error && <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">{state.error}</p>}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Link href="/loans" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border px-5 text-sm font-medium transition hover:bg-primary-soft">Cancel</Link>
        <button type="submit" disabled={isPending} className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:cursor-wait disabled:opacity-60">
          {isPending ? "Saving…" : loanId ? "Save changes" : "Save loan"}
        </button>
      </div>
    </form>
  );
}
