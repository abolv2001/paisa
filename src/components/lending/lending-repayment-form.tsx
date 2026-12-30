"use client";

import { useActionState } from "react";
import {
  recordLendingRepaymentAction,
  type LendingRepaymentFormState,
} from "@/app/actions/lending";
import type { PaymentAccountOption } from "@/lib/finance/accounts";
import {
  EntryActions,
  EntryFeedback,
  entryFieldClass,
  PaymentModeField,
} from "@/components/quick-actions/entry-form-ui";

const initialState: LendingRepaymentFormState = {};

export function LendingRepaymentForm({
  lendingRecordId,
  remainingAmount,
  today,
  accounts,
  clientMutationId,
}: {
  lendingRecordId: string;
  remainingAmount: string;
  today: string;
  accounts?: PaymentAccountOption[];
  clientMutationId: string;
}) {
  const [state, formAction, isPending] = useActionState(
    recordLendingRepaymentAction.bind(null, lendingRecordId),
    initialState
  );

  return (
    <form action={formAction} className="mt-7 space-y-5">
      <input type="hidden" name="clientMutationId" value={clientMutationId} />
      <div className="space-y-2">
        <label htmlFor="repayment-amount" className="text-sm font-medium">
          Amount received (₹)
        </label>
        <input
          id="repayment-amount"
          name="amount"
          type="text"
          inputMode="decimal"
          required
          maxLength={16}
          className={entryFieldClass}
          placeholder="e.g. 2000"
        />
        <p className="text-xs leading-5 text-muted">
          Remaining amount: {remainingAmount}. Partial repayments are allowed.
        </p>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="repayment-date" className="text-sm font-medium">
            Date received
          </label>
          <input
            id="repayment-date"
            name="paymentDate"
            type="date"
            required
            defaultValue={today}
            className={entryFieldClass}
          />
        </div>
        <PaymentModeField accounts={accounts} />
      </div>
      <div className="space-y-2">
        <label htmlFor="repayment-reference" className="text-sm font-medium">
          Reference <span className="text-muted">(optional)</span>
        </label>
        <input
          id="repayment-reference"
          name="reference"
          maxLength={160}
          className={entryFieldClass}
        />
      </div>
      <EntryFeedback error={state.error} saved={false} savedLabel="Repayment" />
      <EntryActions
        pending={isPending}
        cancelHref="/lending"
        submitLabel="Save repayment"
      />
    </form>
  );
}
