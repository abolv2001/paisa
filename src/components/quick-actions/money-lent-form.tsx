"use client";

import { useActionState } from "react";
import {
  recordMoneyLentAction,
  type QuickEntryState,
} from "@/app/actions/quick-entries";
import type { PaymentAccountOption } from "@/lib/finance/accounts";
import {
  EntryActions,
  EntryFeedback,
  entryFieldClass,
  PaymentModeField,
} from "@/components/quick-actions/entry-form-ui";

const initialState: QuickEntryState = {};

export function MoneyLentForm({
  today,
  accounts,
  clientMutationId,
  saved,
}: {
  today: string;
  accounts?: PaymentAccountOption[];
  clientMutationId: string;
  saved: boolean;
}) {
  const [state, formAction, isPending] = useActionState(
    recordMoneyLentAction,
    initialState
  );

  return (
    <form action={formAction} className="mt-7 space-y-5">
      <input type="hidden" name="clientMutationId" value={clientMutationId} />
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="person-name" className="text-sm font-medium">Borrower name</label>
          <input id="person-name" name="personName" required maxLength={120} className={entryFieldClass} />
        </div>
        <div className="space-y-2">
          <label htmlFor="contact-number" className="text-sm font-medium">Contact number <span className="text-muted">(optional)</span></label>
          <input id="contact-number" name="contactNumber" maxLength={32} autoComplete="tel" className={entryFieldClass} />
        </div>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="lent-amount" className="text-sm font-medium">Amount lent (₹)</label>
          <input id="lent-amount" name="amount" type="text" inputMode="decimal" required maxLength={16} className={entryFieldClass} placeholder="5000.00" />
        </div>
        <div className="space-y-2">
          <label htmlFor="lent-date" className="text-sm font-medium">Date lent</label>
          <input id="lent-date" name="lentDate" type="date" required defaultValue={today} className={entryFieldClass} />
        </div>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <PaymentModeField accounts={accounts} />
        <div className="space-y-2">
          <label htmlFor="expected-return-date" className="text-sm font-medium">Expected return date <span className="text-muted">(optional)</span></label>
          <input id="expected-return-date" name="expectedReturnDate" type="date" className={entryFieldClass} />
        </div>
      </div>
      <div className="space-y-2">
        <label htmlFor="lending-notes" className="text-sm font-medium">Notes <span className="text-muted">(optional)</span></label>
        <textarea id="lending-notes" name="notes" rows={3} maxLength={2000} className={`${entryFieldClass} resize-y`} />
      </div>
      <p className="text-xs leading-5 text-muted">
        Money lent is recorded as a receivable, not as an expense.
      </p>

      <EntryFeedback error={state.error} saved={saved} savedLabel="Money lent record" />
      <EntryActions pending={isPending} submitLabel="Save lending record" />
    </form>
  );
}
