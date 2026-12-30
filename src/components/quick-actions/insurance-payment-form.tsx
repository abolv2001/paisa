"use client";

import { useState } from "react";
import { useActionState } from "react";
import {
  recordInsurancePaymentAction,
  type QuickEntryState,
} from "@/app/actions/quick-entries";
import type { PaymentAccountOption } from "@/lib/finance/accounts";
import {
  EntryActions,
  EntryFeedback,
  entryFieldClass,
  PaymentModeField,
} from "@/components/quick-actions/entry-form-ui";

type InsurancePolicyOption = {
  id: string;
  policy_name: string;
  company_name: string;
  premium_amount: string | number;
};

const initialState: QuickEntryState = {};

export function InsurancePaymentForm({
  policies,
  today,
  accounts,
  clientMutationId,
  saved,
}: {
  policies: InsurancePolicyOption[];
  today: string;
  accounts?: PaymentAccountOption[];
  clientMutationId: string;
  saved: boolean;
}) {
  const [state, formAction, isPending] = useActionState(
    recordInsurancePaymentAction,
    initialState
  );
  const [policyId, setPolicyId] = useState(policies[0]?.id ?? "new");
  const [policyType, setPolicyType] = useState("health");
  const [skipPayment, setSkipPayment] = useState(false);

  return (
    <form action={formAction} className="mt-7 space-y-5">
      <input type="hidden" name="clientMutationId" value={clientMutationId} />

      <div className="space-y-2">
        <label htmlFor="insurance-policy" className="text-sm font-medium">Insurance policy</label>
        <select
          id="insurance-policy"
          name="policyId"
          value={policyId}
          onChange={(event) => setPolicyId(event.currentTarget.value)}
          className={entryFieldClass}
        >
          <option value="new">Create a new policy</option>
          {policies.map((policy) => (
            <option key={policy.id} value={policy.id}>
              {policy.policy_name} · {policy.company_name}
            </option>
          ))}
        </select>
      </div>

      <fieldset hidden={policyId !== "new"} className="space-y-5 rounded-2xl border border-border p-4 sm:p-5">
        <legend className="px-1 text-sm font-semibold">New policy details</legend>
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-2">
            <label htmlFor="policy-type" className="text-sm font-medium">Policy type</label>
            <select
              id="policy-type"
              name="policyType"
              value={policyType}
              onChange={(event) => setPolicyType(event.currentTarget.value)}
              required={policyId === "new"}
              className={entryFieldClass}
            >
              <option value="health">Health</option>
              <option value="life">Life</option>
              <option value="vehicle">Vehicle</option>
              <option value="other">Other</option>
            </select>
          </div>
          <div className="space-y-2">
            <label htmlFor="policy-name" className="text-sm font-medium">Policy name</label>
            <input id="policy-name" name="policyName" maxLength={160} required={policyId === "new"} className={entryFieldClass} placeholder="e.g. Family health cover" />
          </div>
          <div className="space-y-2">
            <label htmlFor="company-name" className="text-sm font-medium">Company</label>
            <input id="company-name" name="companyName" maxLength={160} required={policyId === "new"} className={entryFieldClass} />
          </div>
          <div className="space-y-2">
            <label htmlFor="policy-number" className="text-sm font-medium">Policy number <span className="text-muted">(optional)</span></label>
            <input id="policy-number" name="policyNumber" maxLength={100} className={entryFieldClass} />
          </div>
          <div className="space-y-2">
            <label htmlFor="coverage-amount" className="text-sm font-medium">Coverage amount (₹) <span className="text-muted">(optional)</span></label>
            <input id="coverage-amount" name="coverageAmount" type="text" inputMode="decimal" maxLength={16} className={entryFieldClass} />
          </div>
          <div className="space-y-2">
            <label htmlFor="premium-amount" className="text-sm font-medium">Regular premium (₹)</label>
            <input id="premium-amount" name="premiumAmount" type="text" inputMode="decimal" maxLength={16} required={policyId === "new"} className={entryFieldClass} />
          </div>
          <div className="space-y-2">
            <label htmlFor="premium-frequency" className="text-sm font-medium">Premium frequency</label>
            <select id="premium-frequency" name="premiumFrequency" required={policyId === "new"} className={entryFieldClass}>
              <option value="monthly">Monthly</option>
              <option value="quarterly">Quarterly</option>
              <option value="half_yearly">Half-yearly</option>
              <option value="yearly">Yearly</option>
            </select>
          </div>
          <div className="space-y-2">
            <label htmlFor="policy-start-date" className="text-sm font-medium">Policy start date</label>
            <input id="policy-start-date" name="startDate" type="date" defaultValue={today} required={policyId === "new"} className={entryFieldClass} />
          </div>
          {policyType === "life" && (
            <>
              <div className="space-y-2">
                <label htmlFor="policy-maturity-date" className="text-sm font-medium">Maturity date</label>
                <input
                  id="policy-maturity-date"
                  name="maturityDate"
                  type="date"
                  required={policyId === "new" && policyType === "life"}
                  className={entryFieldClass}
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="policy-maturity-amount" className="text-sm font-medium">Maturity amount (₹)</label>
                <input
                  id="policy-maturity-amount"
                  name="maturityAmount"
                  type="text"
                  inputMode="decimal"
                  maxLength={16}
                  required={policyId === "new" && policyType === "life"}
                  className={entryFieldClass}
                  placeholder="e.g. 355200"
                />
              </div>
            </>
          )}
          {policyType !== "life" && (
            <>
              <input type="hidden" name="maturityDate" value="" />
              <input type="hidden" name="maturityAmount" value="" />
            </>
          )}
          <div className="space-y-2">
            <label htmlFor="paid-before-tracking" className="text-sm font-medium">
              Already paid before tracking (₹)
            </label>
            <input
              id="paid-before-tracking"
              name="paidBeforeTracking"
              type="text"
              inputMode="decimal"
              maxLength={16}
              defaultValue="0"
              required={policyId === "new"}
              className={entryFieldClass}
            />
            <p className="text-xs leading-5 text-muted">
              Enter premiums paid before adding this policy. The payment below is recorded separately.
            </p>
          </div>
          <div className="space-y-2">
            <label htmlFor="policy-renewal-date" className="text-sm font-medium">Renewal date <span className="text-muted">(optional)</span></label>
            <input id="policy-renewal-date" name="renewalDate" type="date" className={entryFieldClass} />
          </div>
          <div className="space-y-2">
            <label htmlFor="nominee-details" className="text-sm font-medium">Nominee details <span className="text-muted">(optional)</span></label>
            <input id="nominee-details" name="nomineeDetails" maxLength={500} className={entryFieldClass} />
          </div>
        </div>
        <div className="space-y-2">
          <label htmlFor="policy-notes" className="text-sm font-medium">Policy notes <span className="text-muted">(optional)</span></label>
          <textarea id="policy-notes" name="policyNotes" rows={2} maxLength={2000} className={`${entryFieldClass} resize-y`} />
        </div>
        {policyId === "new" && (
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
              Policy only — skip today&apos;s payment (e.g. financed via loan / paid earlier)
            </span>
          </label>
        )}
      </fieldset>

      {!(policyId === "new" && skipPayment) && (
        <>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <label htmlFor="insurance-payment-amount" className="text-sm font-medium">Payment amount (₹) <span className="text-muted">(optional)</span></label>
              <input id="insurance-payment-amount" name="amount" type="text" inputMode="decimal" maxLength={16} className={entryFieldClass} placeholder="Defaults to regular premium" />
            </div>
            <div className="space-y-2">
              <label htmlFor="insurance-payment-date" className="text-sm font-medium">Payment date</label>
              <input id="insurance-payment-date" name="paymentDate" type="date" required defaultValue={today} className={entryFieldClass} />
            </div>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <PaymentModeField accounts={accounts} />
            <div className="space-y-2">
              <label htmlFor="insurance-reference" className="text-sm font-medium">Reference <span className="text-muted">(optional)</span></label>
              <input id="insurance-reference" name="reference" maxLength={160} className={entryFieldClass} />
            </div>
          </div>
          <p className="text-xs leading-5 text-muted">
            This payment is also recorded as an Insurance Payment expense.
          </p>
        </>
      )}

      <EntryFeedback error={state.error} saved={saved} savedLabel="Insurance payment" />
      <EntryActions
        pending={isPending}
        submitLabel={
          policyId === "new" && skipPayment ? "Save policy" : "Save insurance payment"
        }
      />
    </form>
  );
}
