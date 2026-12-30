"use client";

import Link from "next/link";
import { useActionState } from "react";
import {
  DEFAULT_TRANSACTION_CATEGORIES,
  PAYMENT_MODES,
  type FinanceTransactionType,
} from "@/lib/finance/categories";
import {
  DEFAULT_PAYMENT_ACCOUNTS,
  type PaymentAccountOption,
} from "@/lib/finance/accounts";
import {
  createFinanceTransactionAction,
  updateFinanceTransactionAction,
  type TransactionFormState,
} from "@/app/actions/transactions";

type TransactionFormProps = {
  transactionType: FinanceTransactionType;
  categories: string[];
  today: string;
  accounts?: PaymentAccountOption[];
  clientMutationId?: string;
  transactionId?: string;
  initialValues?: {
    description: string;
    categoryName: string;
    amount: string | number;
    transactionDate: string;
    paymentMode: string | null;
    notes: string | null;
  };
};

const initialState: TransactionFormState = {};

export function TransactionForm({
  transactionType,
  categories,
  today,
  accounts = DEFAULT_PAYMENT_ACCOUNTS,
  clientMutationId,
  transactionId,
  initialValues,
}: TransactionFormProps) {
  const action = transactionId
    ? updateFinanceTransactionAction
    : createFinanceTransactionAction;
  const [state, formAction, isPending] = useActionState(
    action,
    initialState
  );
  const categoryOptions = [
    ...new Set([
      ...DEFAULT_TRANSACTION_CATEGORIES[transactionType],
      ...categories,
    ]),
  ];
  const existingPaymentMode = initialValues?.paymentMode ?? "";
  const hasLegacyPaymentMode =
    existingPaymentMode !== "" &&
    !accounts.some((a) => a.id === existingPaymentMode);

  return (
    <form action={formAction} className="mt-7 space-y-5">
      <input type="hidden" name="transactionType" value={transactionType} />
      {transactionId ? (
        <input type="hidden" name="transactionId" value={transactionId} />
      ) : (
        <input
          type="hidden"
          name="clientMutationId"
          value={clientMutationId}
        />
      )}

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
          defaultValue={initialValues?.description}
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
            defaultValue={initialValues?.categoryName}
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
            defaultValue={initialValues?.amount}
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
            defaultValue={initialValues?.transactionDate ?? today}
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
            defaultValue={existingPaymentMode}
            className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground outline-none transition focus-visible:border-primary"
          >
            <option value="" disabled>
              Choose an account
            </option>
            {hasLegacyPaymentMode && (
              <option value={existingPaymentMode}>
                {PAYMENT_MODES[existingPaymentMode as keyof typeof PAYMENT_MODES] ?? existingPaymentMode}
                {" (existing)"}
              </option>
            )}
            {accounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.label}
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
          defaultValue={initialValues?.notes ?? ""}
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
          {isPending
            ? "Saving…"
            : transactionId
              ? "Save changes"
              : `Save ${transactionType}`}
        </button>
      </div>
    </form>
  );
}
