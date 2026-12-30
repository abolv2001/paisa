"use client";

import Link from "next/link";
import { useActionState } from "react";
import {
  DEFAULT_PAYMENT_ACCOUNTS,
  type PaymentAccountOption,
} from "@/lib/finance/accounts";
import {
  createAccountTransferAction,
  updateAccountTransferAction,
  type TransactionFormState,
} from "@/app/actions/transactions";

type TransferFormProps = {
  today: string;
  accounts?: PaymentAccountOption[];
  clientMutationId?: string;
  transferId?: string;
  initialValues?: {
    fromMode: string;
    toMode: string;
    amount: string | number;
    transferDate: string;
    description: string;
    notes: string | null;
  };
};

const initialState: TransactionFormState = {};

export function TransferForm({
  today,
  accounts = DEFAULT_PAYMENT_ACCOUNTS,
  clientMutationId,
  transferId,
  initialValues,
}: TransferFormProps) {
  const action = transferId
    ? updateAccountTransferAction
    : createAccountTransferAction;
  const [state, formAction, isPending] = useActionState(action, initialState);

  return (
    <form action={formAction} className="mt-7 space-y-5">
      {transferId ? (
        <input type="hidden" name="transferId" value={transferId} />
      ) : (
        <input
          type="hidden"
          name="clientMutationId"
          value={clientMutationId}
        />
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="from-mode" className="text-sm font-medium">
            From account
          </label>
          <select
            id="from-mode"
            name="fromMode"
            required
            defaultValue={initialValues?.fromMode ?? ""}
            className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground outline-none transition focus-visible:border-primary"
          >
            <option value="" disabled>
              Choose source account
            </option>
            {accounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          <label htmlFor="to-mode" className="text-sm font-medium">
            To account
          </label>
          <select
            id="to-mode"
            name="toMode"
            required
            defaultValue={initialValues?.toMode ?? ""}
            className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground outline-none transition focus-visible:border-primary"
          >
            <option value="" disabled>
              Choose destination account
            </option>
            {accounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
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
            placeholder="3500.00"
          />
          <p className="text-xs text-muted">Up to two decimal places.</p>
        </div>

        <div className="space-y-2">
          <label htmlFor="transfer-date" className="text-sm font-medium">
            Date
          </label>
          <input
            id="transfer-date"
            name="transferDate"
            type="date"
            required
            defaultValue={initialValues?.transferDate ?? today}
            className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground outline-none transition focus-visible:border-primary"
          />
        </div>
      </div>

      <div className="space-y-2">
        <label htmlFor="description" className="text-sm font-medium">
          Description
        </label>
        <input
          id="description"
          name="description"
          type="text"
          maxLength={200}
          autoComplete="off"
          defaultValue={initialValues?.description ?? "Internal Transfer"}
          className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground outline-none transition placeholder:text-muted focus-visible:border-primary"
          placeholder="e.g. Cash deposit to SIB"
        />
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
          placeholder="Add any details about this transfer"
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
            : transferId
              ? "Save changes"
              : "Save transfer"}
        </button>
      </div>
    </form>
  );
}
