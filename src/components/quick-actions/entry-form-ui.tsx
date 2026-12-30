import Link from "next/link";
import {
  DEFAULT_PAYMENT_ACCOUNTS,
  type PaymentAccountOption,
} from "@/lib/finance/accounts";

export const entryFieldClass =
  "w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground outline-none transition focus-visible:border-primary";

export function PaymentModeField({
  accounts = DEFAULT_PAYMENT_ACCOUNTS,
}: {
  accounts?: PaymentAccountOption[];
}) {
  return (
    <div className="space-y-2">
      <label htmlFor="payment-mode" className="text-sm font-medium">
        Paid via
      </label>
      <select
        id="payment-mode"
        name="paymentMode"
        required
        defaultValue=""
        className={entryFieldClass}
      >
        <option value="" disabled>Choose an account</option>
        {accounts.map((acc) => (
          <option key={acc.id} value={acc.id}>{acc.label}</option>
        ))}
      </select>
    </div>
  );
}

export function EntryFeedback({
  error,
  saved,
  savedLabel,
}: {
  error?: string;
  saved: boolean;
  savedLabel: string;
}) {
  return (
    <>
      {saved && (
        <p
          role="status"
          className="rounded-xl border border-primary/30 bg-primary-soft px-4 py-3 text-sm text-primary"
        >
          {savedLabel} saved successfully.
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300"
        >
          {error}
        </p>
      )}
    </>
  );
}

export function EntryActions({
  pending,
  cancelHref = "/",
  submitLabel,
}: {
  pending: boolean;
  cancelHref?: string;
  submitLabel: string;
}) {
  return (
    <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
      <Link
        href={cancelHref}
        className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border px-5 text-sm font-medium transition hover:bg-primary-soft"
      >
        Cancel
      </Link>
      <button
        type="submit"
        disabled={pending}
        className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:cursor-wait disabled:opacity-60"
      >
        {pending ? "Saving…" : submitLabel}
      </button>
    </div>
  );
}
