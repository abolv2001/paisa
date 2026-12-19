"use client";

import { useState } from "react";
import { useActionState } from "react";
import {
  recordSavingsDepositAction,
  type QuickEntryState,
} from "@/app/actions/quick-entries";
import {
  EntryActions,
  EntryFeedback,
  entryFieldClass,
  PaymentModeField,
} from "@/components/quick-actions/entry-form-ui";

type SavingsAccountOption = {
  id: string;
  account_name: string;
  bank_name: string | null;
};

const initialState: QuickEntryState = {};

export function SavingsDepositForm({
  accounts,
  today,
  clientMutationId,
  saved,
}: {
  accounts: SavingsAccountOption[];
  today: string;
  clientMutationId: string;
  saved: boolean;
}) {
  const [state, formAction, isPending] = useActionState(
    recordSavingsDepositAction,
    initialState
  );
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? "");

  return (
    <form action={formAction} className="mt-7 space-y-5">
      <input type="hidden" name="clientMutationId" value={clientMutationId} />

      <div className="space-y-2">
        <label htmlFor="savings-account" className="text-sm font-medium">Savings account</label>
        <select
          id="savings-account"
          name="accountId"
          value={accountId}
          onChange={(event) => setAccountId(event.currentTarget.value)}
          className={entryFieldClass}
        >
          <option value="">Create a new savings account</option>
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>
              {account.account_name}{account.bank_name ? ` · ${account.bank_name}` : ""}
            </option>
          ))}
        </select>
      </div>

      <fieldset hidden={accountId !== ""} className="grid gap-5 sm:grid-cols-2">
        <legend className="mb-3 text-xs text-muted">
          New account details
        </legend>
        <div className="space-y-2">
          <label htmlFor="account-name" className="text-sm font-medium">Account name</label>
          <input id="account-name" name="accountName" maxLength={120} required={accountId === ""} className={entryFieldClass} placeholder="e.g. Emergency savings" />
        </div>
        <div className="space-y-2">
          <label htmlFor="bank-name" className="text-sm font-medium">Bank name <span className="text-muted">(optional)</span></label>
          <input id="bank-name" name="bankName" maxLength={120} className={entryFieldClass} placeholder="e.g. SIB" />
        </div>
        <div className="space-y-2">
          <label htmlFor="account-type" className="text-sm font-medium">Account type</label>
          <select id="account-type" name="accountType" className={entryFieldClass}>
            <option value="bank">Bank</option>
            <option value="cash">Cash</option>
            <option value="other">Other</option>
          </select>
        </div>
      </fieldset>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="deposit-amount" className="text-sm font-medium">Deposit amount (₹)</label>
          <input id="deposit-amount" name="amount" type="text" inputMode="decimal" required maxLength={16} className={entryFieldClass} placeholder="2500.00" />
        </div>
        <div className="space-y-2">
          <label htmlFor="deposit-date" className="text-sm font-medium">Date</label>
          <input id="deposit-date" name="date" type="date" required defaultValue={today} className={entryFieldClass} />
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <PaymentModeField />
        <div className="space-y-2">
          <label htmlFor="deposit-reference" className="text-sm font-medium">Reference <span className="text-muted">(optional)</span></label>
          <input id="deposit-reference" name="reference" maxLength={160} className={entryFieldClass} />
        </div>
      </div>

      <div className="space-y-2">
        <label htmlFor="deposit-notes" className="text-sm font-medium">Notes <span className="text-muted">(optional)</span></label>
        <textarea id="deposit-notes" name="notes" rows={3} maxLength={2000} className={`${entryFieldClass} resize-y`} />
      </div>
      <p className="text-xs leading-5 text-muted">
        Savings deposits update the savings ledger and are not counted as income or expenses.
      </p>

      <EntryFeedback error={state.error} saved={saved} savedLabel="Savings deposit" />
      <EntryActions pending={isPending} submitLabel="Save deposit" />
    </form>
  );
}
