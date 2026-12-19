"use client";

import Link from "next/link";
import { useActionState } from "react";
import {
  DEFAULT_TRANSACTION_CATEGORIES,
  TRANSACTION_PAYMENT_MODES,
  type FinanceTransactionType,
} from "@/lib/finance/categories";
import {
  createFinanceTransactionAction,
  type TransactionFormState,
} from "@/app/actions/transactions";

type TransactionFormProps = {
  transactionType: FinanceTransactionType;
  categories: string[];
  today: string;
  clientMutationId: string;
};

const initialState: TransactionFormState = {};

export function TransactionForm({
  transactionType,
  categories,
  today,
  clientMutationId,
}: TransactionFormProps) {
  const [state, formAction, isPending] = useActionState(
    createFinanceTransactionAction,
    initialState
  );
  const categoryOptions = [
    ...new Set([
      ...DEFAULT_TRANSACTION_CATEGORIES[transactionType],
      ...categories,
    ]),
  ];

  return (
    <form action={formAction} className="mt-7 space-y-5">
      <input type="hidden" name="transactionType" value={transactionType} />
      <input
        type="hidden"
        name="clientMutationId"
        value={clientMutationId}
      />

      <div className="space-y-2">
        <label htmlFor="description" className="text-sm font-medium">
          Description
        </label>
        <input
          id="description"
          name="description"
          type="text"
          required
          maxLength={200}
          autoComplete="off"
          className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground outline-none transition placeholder:text-muted focus-visible:border-primary"
          placeholder={transactionType === "income" ? "e.g. Client payment" : "e.g. Grocery shopping"}
        />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="category-name" className="text-sm font-medium">
            Category
          </label>
          <input
            id="category-name"
            name="categoryName"
            type="text"
            required
            maxLength={80}
            list="transaction-category-options"
            autoComplete="off"
            className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground outline-none transition placeholder:text-muted focus-visible:border-primary"
            placeholder="Choose or type a category"
          />
          <datalist id="transaction-category-options">
            {categoryOptions.map((category) => (
              <option key={category} value={category} />
            ))}
          </datalist>
        </div>

        <div className="space-y-2">
          <label htmlFor="amount" className="text-sm font-medium">
            Amount (₹)
          </label>
          <input
            id="amount"
            name="amount"
            type="text"
            inputMode="decimal"
            required
            maxLength={16}
            autoComplete="off"
            className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground outline-none transition placeholder:text-muted focus-visible:border-primary"
            placeholder="2500.00"
          />
          <p className="text-xs text-muted">Up to two decimal places.</p>
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="transaction-date" className="text-sm font-medium">
            Date
          </label>
          <input
            id="transaction-date"
            name="transactionDate"
            type="date"
            required
            defaultValue={today}
            className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground outline-none transition focus-visible:border-primary"
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="payment-mode" className="text-sm font-medium">
            Account / payment mode
          </label>
          <select
            id="payment-mode"
            name="paymentMode"
            required
            defaultValue=""
            className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground outline-none transition focus-visible:border-primary"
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
      </div>

      <div className="space-y-2">
        <label htmlFor="notes" className="text-sm font-medium">
          Notes <span className="text-muted">(optional)</span>
        </label>
        <textarea
          id="notes"
          name="notes"
          rows={3}
          maxLength={2000}
          className="w-full resize-y rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground outline-none transition placeholder:text-muted focus-visible:border-primary"
          placeholder="Add any details you want to remember"
        />
      </div>

      {state.error && (
        <p
          role="alert"
          className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300"
        >
          {state.error}
        </p>
      )}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Link
          href="/transactions"
          className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border px-5 text-sm font-medium transition hover:bg-primary-soft"
        >
          Cancel
        </Link>
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:cursor-wait disabled:opacity-60"
        >
          {isPending ? "Saving…" : `Save ${transactionType}`}
        </button>
      </div>
    </form>
  );
}
