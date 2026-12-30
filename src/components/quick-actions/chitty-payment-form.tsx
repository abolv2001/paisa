"use client";

import { useState } from "react";
import { useActionState } from "react";
import {
  recordChittyPaymentAction,
  type QuickEntryState,
} from "@/app/actions/quick-entries";
import type { PaymentAccountOption } from "@/lib/finance/accounts";
import {
  EntryActions,
  EntryFeedback,
  entryFieldClass,
  PaymentModeField,
} from "@/components/quick-actions/entry-form-ui";

type ChittyOption = {
  id: string;
  name: string;
  monthly_installment: string | number;
  status: string;
};

const initialState: QuickEntryState = {};

export function ChittyPaymentForm({
  chitties,
  today,
  accounts,
  clientMutationId,
  saved,
}: {
  chitties: ChittyOption[];
  today: string;
  accounts?: PaymentAccountOption[];
  clientMutationId: string;
  saved: boolean;
}) {
  const [state, formAction, isPending] = useActionState(
    recordChittyPaymentAction,
    initialState
  );
  const [chittyId, setChittyId] = useState(
    chitties.find((chitty) => chitty.status === "active")?.id ?? "new"
  );
  const [skipPayment, setSkipPayment] = useState(false);

  return (
    <form action={formAction} className="mt-7 space-y-5">
      <input type="hidden" name="clientMutationId" value={clientMutationId} />

      <div className="space-y-2">
        <label htmlFor="chitty-record" className="text-sm font-medium">Chitty</label>
        <select
          id="chitty-record"
          name="chittyId"
          value={chittyId}
          onChange={(event) => setChittyId(event.currentTarget.value)}
          className={entryFieldClass}
        >
          <option value="new">Create a new chitty</option>
          {chitties.map((chitty) => (
            <option key={chitty.id} value={chitty.id} disabled={chitty.status !== "active"}>
              {chitty.name}{chitty.status !== "active" ? " · Completed" : ""}
            </option>
          ))}
        </select>
      </div>

      <fieldset hidden={chittyId !== "new"} className="space-y-5 rounded-2xl border border-border p-4 sm:p-5">
        <legend className="px-1 text-sm font-semibold">New chitty details</legend>
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-2">
            <label htmlFor="chitty-name" className="text-sm font-medium">Chitty name</label>
            <input id="chitty-name" name="chittyName" maxLength={120} required={chittyId === "new"} className={entryFieldClass} placeholder="e.g. Monthly chitty" />
          </div>
          <div className="space-y-2">
            <label htmlFor="chitty-total-amount" className="text-sm font-medium">Total amount (₹)</label>
            <input id="chitty-total-amount" name="totalAmount" type="text" inputMode="decimal" maxLength={16} required={chittyId === "new"} className={entryFieldClass} />
          </div>
          <div className="space-y-2">
            <label htmlFor="chitty-installment" className="text-sm font-medium">Monthly installment (₹)</label>
            <input id="chitty-installment" name="monthlyInstallment" type="text" inputMode="decimal" maxLength={16} required={chittyId === "new"} className={entryFieldClass} />
          </div>
          <div className="space-y-2">
            <label htmlFor="chitty-tenure" className="text-sm font-medium">Tenure (months)</label>
            <input id="chitty-tenure" name="totalTenureMonths" type="number" min={1} max={1200} required={chittyId === "new"} className={entryFieldClass} />
          </div>
          <div className="space-y-2">
            <label htmlFor="chitty-start-date" className="text-sm font-medium">Start date</label>
            <input id="chitty-start-date" name="startDate" type="date" defaultValue={today} required={chittyId === "new"} className={entryFieldClass} />
          </div>
          <div className="space-y-2">
            <label htmlFor="chitty-end-date" className="text-sm font-medium">End date</label>
            <input id="chitty-end-date" name="endDate" type="date" required={chittyId === "new"} className={entryFieldClass} />
          </div>
          <div className="space-y-2">
            <label htmlFor="chitty-due-day" className="text-sm font-medium">Due day</label>
            <input id="chitty-due-day" name="dueDay" type="number" min={1} max={31} required={chittyId === "new"} className={entryFieldClass} />
          </div>
          <div className="space-y-2">
            <label htmlFor="chitty-prize" className="text-sm font-medium">Prize amount (₹) <span className="text-muted">(optional)</span></label>
            <input id="chitty-prize" name="prizeAmount" type="text" inputMode="decimal" maxLength={16} className={entryFieldClass} />
          </div>
          <div className="space-y-2">
            <label htmlFor="chitty-commission" className="text-sm font-medium">Commission/discount (₹)</label>
            <input id="chitty-commission" name="commissionOrDiscount" type="text" inputMode="decimal" maxLength={16} defaultValue="0" className={entryFieldClass} />
          </div>
          <div className="space-y-2">
            <label htmlFor="chitty-deductions" className="text-sm font-medium">Other deductions (₹)</label>
            <input id="chitty-deductions" name="otherDeductions" type="text" inputMode="decimal" maxLength={16} defaultValue="0" className={entryFieldClass} />
          </div>
        </div>
        <div className="space-y-2">
          <label htmlFor="chitty-notes" className="text-sm font-medium">Notes <span className="text-muted">(optional)</span></label>
          <textarea id="chitty-notes" name="chittyNotes" rows={2} maxLength={2000} className={`${entryFieldClass} resize-y`} />
        </div>
        {chittyId === "new" && (
          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-border bg-background px-4 py-3 text-sm">
            <input
              type="checkbox"
              name="skipPayment"
              value="1"
              checked={skipPayment}
              onChange={(event) => setSkipPayment(event.currentTarget.checked)}
              className="h-4 w-4 accent-[var(--primary)]"
            />
            <span>
              Chitty only — skip today&apos;s payment (e.g. already prized / paying from next month)
            </span>
          </label>
        )}
      </fieldset>

      {!(chittyId === "new" && skipPayment) && (
        <>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <label htmlFor="chitty-payment-amount" className="text-sm font-medium">Payment amount (₹) <span className="text-muted">(optional)</span></label>
              <input id="chitty-payment-amount" name="amount" type="text" inputMode="decimal" maxLength={16} className={entryFieldClass} placeholder="Defaults to monthly installment" />
            </div>
            <div className="space-y-2">
              <label htmlFor="chitty-payment-date" className="text-sm font-medium">Payment date</label>
              <input id="chitty-payment-date" name="paymentDate" type="date" required defaultValue={today} className={entryFieldClass} />
            </div>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <PaymentModeField accounts={accounts} />
            <div className="space-y-2">
              <label htmlFor="chitty-reference" className="text-sm font-medium">Reference <span className="text-muted">(optional)</span></label>
              <input id="chitty-reference" name="reference" maxLength={160} className={entryFieldClass} />
            </div>
          </div>
          <p className="text-xs leading-5 text-muted">
            This payment is also recorded as a Chitty Payment expense.
          </p>
        </>
      )}

      <EntryFeedback error={state.error} saved={saved} savedLabel="Chitty payment" />
      <EntryActions
        pending={isPending}
        submitLabel={
          chittyId === "new" && skipPayment ? "Save chitty" : "Save chitty payment"
        }
      />
    </form>
  );
}
