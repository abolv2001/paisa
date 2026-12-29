"use client";

import { useActionState, useState } from "react";
import { AlertTriangle } from "lucide-react";
import {
  createMoneyCreditAction,
  type CreditFormState,
} from "@/app/actions/credit";
import { TRANSACTION_PAYMENT_MODES } from "@/lib/finance/categories";
import { formatRupees } from "@/lib/finance/format";
import {
  EntryActions,
  EntryFeedback,
  entryFieldClass,
} from "@/components/quick-actions/entry-form-ui";

const initialState: CreditFormState = {};

export function CreditForm({
  today,
  clientMutationId,
  currentMonthBorrowed,
}: {
  today: string;
  clientMutationId: string;
  currentMonthBorrowed: string;
}) {
  const [state, formAction, isPending] = useActionState(
    createMoneyCreditAction,
    initialState
  );
  const [amountInput, setAmountInput] = useState("");

  const existingNum = Number(currentMonthBorrowed) || 0;
  const enteredNum = Number(amountInput) || 0;
  const projectedTotal = existingNum + enteredNum;
  const willExceedLimit = projectedTotal > 5000;

  return (
    <form action={formAction} className="mt-7 space-y-5">
      <input type="hidden" name="clientMutationId" value={clientMutationId} />

      {willExceedLimit && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/12 px-4 py-3 text-sm text-amber-800 dark:text-amber-200"
        >
          <AlertTriangle aria-hidden="true" size={18} className="mt-0.5 shrink-0" />
          <div>
            <p className="font-semibold">Monthly Credit Limit Alert (₹5,000)</p>
            <p className="mt-0.5 text-xs">
              This month&apos;s credit total will be{" "}
              <span className="font-semibold">
                {formatRupees(projectedTotal.toFixed(2))}
              </span>{" "}
              (exceeds your ₹5,000 monthly limit).
            </p>
          </div>
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="credit-person" className="text-sm font-medium">
            Person / Lender Name
          </label>
          <input
            id="credit-person"
            name="personName"
            type="text"
            required
            maxLength={120}
            autoComplete="off"
            className={entryFieldClass}
            placeholder="Who did you borrow from?"
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="credit-amount" className="text-sm font-medium">
            Amount (₹)
          </label>
          <input
            id="credit-amount"
            name="amount"
            type="text"
            inputMode="decimal"
            required
            maxLength={16}
            autoComplete="off"
            value={amountInput}
            onChange={(e) => setAmountInput(e.target.value)}
            className={entryFieldClass}
            placeholder="0.00"
          />
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="credit-mode" className="text-sm font-medium">
            Received into account
          </label>
          <select
            id="credit-mode"
            name="paymentMode"
            required
            defaultValue=""
            className={entryFieldClass}
          >
            <option value="" disabled>
              Choose an account
            </option>
            {Object.entries(TRANSACTION_PAYMENT_MODES).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          <label htmlFor="credit-purpose" className="text-sm font-medium">
            Purpose
          </label>
          <input
            id="credit-purpose"
            name="purpose"
            type="text"
            required
            maxLength={200}
            autoComplete="off"
            className={entryFieldClass}
            placeholder="Reason for borrowing"
          />
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="credit-date" className="text-sm font-medium">
            Borrowed date
          </label>
          <input
            id="credit-date"
            name="creditDate"
            type="date"
            required
            defaultValue={today}
            className={entryFieldClass}
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="credit-due-date" className="text-sm font-medium">
            Return date <span className="text-muted">(optional)</span>
          </label>
          <input
            id="credit-due-date"
            name="dueDate"
            type="date"
            className={entryFieldClass}
          />
        </div>
      </div>

      <div className="space-y-2">
        <label htmlFor="credit-notes" className="text-sm font-medium">
          Notes <span className="text-muted">(optional)</span>
        </label>
        <textarea
          id="credit-notes"
          name="notes"
          rows={2}
          maxLength={2000}
          className={`${entryFieldClass} resize-y`}
        />
      </div>

      <p className="text-xs leading-5 text-muted">
        Saving this entry also adds it as Income to your selected account balance.
      </p>

      <EntryFeedback error={state.error} saved={false} savedLabel="Money credit" />
      <EntryActions
        pending={isPending}
        cancelHref="/credit"
        submitLabel="Save money credit"
      />
    </form>
  );
}
