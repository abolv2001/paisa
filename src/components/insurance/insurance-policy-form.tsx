"use client";

import { useState } from "react";
import { useActionState } from "react";
import {
  updateInsurancePolicyAction,
  type InsurancePolicyFormState,
} from "@/app/actions/insurance";
import {
  EntryActions,
  EntryFeedback,
  entryFieldClass,
} from "@/components/quick-actions/entry-form-ui";

const initialState: InsurancePolicyFormState = {};

type InsurancePolicyValues = {
  policy_type: string;
  policy_name: string;
  company_name: string;
  policy_number: string | null;
  coverage_amount: string | number | null;
  premium_amount: string | number;
  premium_frequency: string;
  start_date: string;
  maturity_date: string | null;
  maturity_amount: string | number | null;
  paid_before_tracking: string | number;
  renewal_date: string | null;
  nominee_details: string | null;
  status: string;
  notes: string | null;
};

export function InsurancePolicyForm({
  policyId,
  initialValues,
}: {
  policyId: string;
  initialValues: InsurancePolicyValues;
}) {
  const [state, formAction, isPending] = useActionState(
    updateInsurancePolicyAction.bind(null, policyId),
    initialState
  );
  const [policyType, setPolicyType] = useState(initialValues.policy_type);

  return (
    <form action={formAction} className="mt-7 space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="policy-type" className="text-sm font-medium">Policy type</label>
          <select
            id="policy-type"
            name="policyType"
            value={policyType}
            onChange={(event) => setPolicyType(event.currentTarget.value)}
            required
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
          <input id="policy-name" name="policyName" required maxLength={160} defaultValue={initialValues.policy_name} className={entryFieldClass} />
        </div>
        <div className="space-y-2">
          <label htmlFor="company-name" className="text-sm font-medium">Company</label>
          <input id="company-name" name="companyName" required maxLength={160} defaultValue={initialValues.company_name} className={entryFieldClass} />
        </div>
        <div className="space-y-2">
          <label htmlFor="policy-number" className="text-sm font-medium">
            Policy number <span className="text-muted">(optional)</span>
          </label>
          <input id="policy-number" name="policyNumber" maxLength={100} defaultValue={initialValues.policy_number ?? ""} className={entryFieldClass} />
        </div>
        <div className="space-y-2">
          <label htmlFor="coverage-amount" className="text-sm font-medium">
            Coverage amount (₹) <span className="text-muted">(optional)</span>
          </label>
          <input id="coverage-amount" name="coverageAmount" type="text" inputMode="decimal" maxLength={16} defaultValue={initialValues.coverage_amount ?? ""} className={entryFieldClass} />
        </div>
        <div className="space-y-2">
          <label htmlFor="premium-amount" className="text-sm font-medium">Regular premium (₹)</label>
          <input id="premium-amount" name="premiumAmount" type="text" inputMode="decimal" maxLength={16} required defaultValue={initialValues.premium_amount} className={entryFieldClass} />
        </div>
        <div className="space-y-2">
          <label htmlFor="premium-frequency" className="text-sm font-medium">Premium frequency</label>
          <select id="premium-frequency" name="premiumFrequency" required defaultValue={initialValues.premium_frequency} className={entryFieldClass}>
            <option value="monthly">Monthly</option>
            <option value="quarterly">Quarterly</option>
            <option value="half_yearly">Half-yearly</option>
            <option value="yearly">Yearly</option>
          </select>
        </div>
        <div className="space-y-2">
          <label htmlFor="policy-start-date" className="text-sm font-medium">Policy start date</label>
          <input id="policy-start-date" name="startDate" type="date" required defaultValue={initialValues.start_date} className={entryFieldClass} />
        </div>
        {policyType === "life" ? (
          <>
            <div className="space-y-2">
              <label htmlFor="policy-maturity-date" className="text-sm font-medium">Maturity date</label>
              <input
                id="policy-maturity-date"
                name="maturityDate"
                type="date"
                required
                defaultValue={initialValues.maturity_date ?? ""}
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
                required
                defaultValue={initialValues.maturity_amount ?? ""}
                className={entryFieldClass}
              />
            </div>
          </>
        ) : (
          <>
            <input type="hidden" name="maturityDate" value="" />
            <input type="hidden" name="maturityAmount" value="" />
          </>
        )}
        <div className="space-y-2">
          <label htmlFor="paid-before-tracking" className="text-sm font-medium">
            Already paid before tracking (₹)
          </label>
          <input id="paid-before-tracking" name="paidBeforeTracking" type="text" inputMode="decimal" maxLength={16} defaultValue={initialValues.paid_before_tracking} className={entryFieldClass} />
        </div>
        <div className="space-y-2">
          <label htmlFor="policy-renewal-date" className="text-sm font-medium">
            Renewal date <span className="text-muted">(optional)</span>
          </label>
          <input id="policy-renewal-date" name="renewalDate" type="date" defaultValue={initialValues.renewal_date ?? ""} className={entryFieldClass} />
        </div>
        <div className="space-y-2">
          <label htmlFor="nominee-details" className="text-sm font-medium">
            Nominee details <span className="text-muted">(optional)</span>
          </label>
          <input id="nominee-details" name="nomineeDetails" maxLength={500} defaultValue={initialValues.nominee_details ?? ""} className={entryFieldClass} />
        </div>
        <div className="space-y-2">
          <label htmlFor="policy-status" className="text-sm font-medium">Status</label>
          <select id="policy-status" name="status" required defaultValue={initialValues.status} className={entryFieldClass}>
            <option value="active">Active</option>
            <option value="expired">Expired</option>
          </select>
        </div>
      </div>
      <div className="space-y-2">
        <label htmlFor="policy-notes" className="text-sm font-medium">
          Policy notes <span className="text-muted">(optional)</span>
        </label>
        <textarea id="policy-notes" name="notes" rows={3} maxLength={2000} defaultValue={initialValues.notes ?? ""} className={`${entryFieldClass} resize-y`} />
      </div>

      <EntryFeedback error={state.error} saved={false} savedLabel="Insurance policy" />
      <EntryActions pending={isPending} cancelHref="/insurance" submitLabel="Save changes" />
    </form>
  );
}
