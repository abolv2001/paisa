"use client";

import { useActionState } from "react";
import {
  recordCreditRepaymentAction,
  type CreditFormState,
} from "@/app/actions/credit";
import {
  DEFAULT_PAYMENT_ACCOUNTS,
  type PaymentAccountOption,
} from "@/lib/finance/accounts";
import {
  EntryActions,
  EntryFeedback,
  entryFieldClass,
} from "@/components/quick-actions/entry-form-ui";

const initialState: CreditFormState = {};

export function CreditRepaymentForm({
  creditId,
  remainingAmount,
  today,
  accounts = DEFAULT_PAYMENT_ACCOUNTS,
  clientMutationId,
}: {
  creditId: string;
  remainingAmount: string;
  today: string;
  accounts?: PaymentAccountOption[];
  clientMutationId: string;
}) {
  const [state, formAction, isPending] = useActionState(
    recordCreditRepaymentAction.bind(null, creditId),
    initialState
  );

  return (
    <form action={formAction} className="mt-7 space-y-5">
      <input type="hidden" name="clientMutationId" value={clientMutationId} />

      <div className="space-y-2">
        <label htmlFor="credit-return-amount" className="text-sm font-medium">
          Return amount (₹)
        </label>
        <input
          id="credit-return-amount"
          name="amount"
          type="text"
          inputMode="decimal"
          required
          maxLength={16}
          autoComplete="off"
          className={entryFieldClass}
          placeholder="0.00"
        />
        <p className="text-xs leading-5 text-muted">
          Remaining to return: {remainingAmount}. Partial returns are allowed.
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="credit-return-date" className="text-sm font-medium">
            Return date
          </label>
          <input
            id="credit-return-date"
            name="paymentDate"
            type="date"
            required
            defaultValue={today}
            className={entryFieldClass}
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="credit-return-mode" className="text-sm font-medium">
            Paid from account
          </label>
          <select
            id="credit-return-mode"
            name="paymentMode"
            required
            defaultValue=""
            className={entryFieldClass}
          >
            <option value="" disabled>
              Choose an account
            </option>
            {accounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="space-y-2">
        <label htmlFor="credit-return-notes" className="text-sm font-medium">
          Notes <span className="text-muted">(optional)</span>
        </label>
        <input
          id="credit-return-notes"
          name="notes"
          maxLength={500}
          className={entryFieldClass}
        />
      </div>

      <p className="text-xs leading-5 text-muted">
        This return will also be recorded as an Expense in your selected account.
      </p>

      <EntryFeedback error={state.error} saved={false} savedLabel="Credit return" />
      <EntryActions
        pending={isPending}
        cancelHref="/credit"
        submitLabel="Save return payment"
      />
    </form>
  );
}
