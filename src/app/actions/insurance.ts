"use server";

import { redirect } from "next/navigation";
import { normalizeMoney } from "@/lib/finance/money";
import { createClient } from "@/lib/supabase/server";

export type InsurancePolicyFormState = { error?: string };

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export async function updateInsurancePolicyAction(
  policyId: string,
  _previousState: InsurancePolicyFormState,
  formData: FormData
): Promise<InsurancePolicyFormState> {
  if (!UUID.test(policyId)) {
    return { error: "This insurance policy could not be found." };
  }

  const policyTypeValue = formData.get("policyType");
  const policyNameValue = formData.get("policyName");
  const companyNameValue = formData.get("companyName");
  const policyNumberValue = formData.get("policyNumber");
  const coverageValue = formData.get("coverageAmount");
  const premiumValue = formData.get("premiumAmount");
  const frequencyValue = formData.get("premiumFrequency");
  const startDateValue = formData.get("startDate");
  const maturityDateValue = formData.get("maturityDate");
  const maturityAmountValue = formData.get("maturityAmount");
  const paidBeforeTrackingValue = formData.get("paidBeforeTracking");
  const renewalDateValue = formData.get("renewalDate");
  const nomineeValue = formData.get("nomineeDetails");
  const statusValue = formData.get("status");
  const notesValue = formData.get("notes");

  if (
    typeof policyTypeValue !== "string" ||
    typeof policyNameValue !== "string" ||
    typeof companyNameValue !== "string" ||
    typeof policyNumberValue !== "string" ||
    typeof coverageValue !== "string" ||
    typeof premiumValue !== "string" ||
    typeof frequencyValue !== "string" ||
    typeof startDateValue !== "string" ||
    typeof maturityDateValue !== "string" ||
    typeof maturityAmountValue !== "string" ||
    typeof paidBeforeTrackingValue !== "string" ||
    typeof renewalDateValue !== "string" ||
    typeof nomineeValue !== "string" ||
    typeof statusValue !== "string" ||
    typeof notesValue !== "string"
  ) {
    return { error: "Complete the policy fields with valid values." };
  }

  const policyType = policyTypeValue.trim();
  const policyName = policyNameValue.trim();
  const companyName = companyNameValue.trim();
  const policyNumber = policyNumberValue.trim();
  const coverageInput = coverageValue.trim();
  const premiumAmount = normalizeMoney(premiumValue.trim());
  const premiumFrequency = frequencyValue.trim();
  const startDate = startDateValue.trim();
  const maturityDateInput = maturityDateValue.trim();
  const maturityAmountInput = maturityAmountValue.trim();
  const paidBeforeTracking = paidBeforeTrackingValue.trim()
    ? normalizeMoney(paidBeforeTrackingValue.trim(), true)
    : "0.00";
  const renewalDate = renewalDateValue.trim();
  const nomineeDetails = nomineeValue.trim();
  const status = statusValue.trim();
  const notes = notesValue.trim();
  const coverageAmount = coverageInput
    ? normalizeMoney(coverageInput, true)
    : null;
  const maturityDate =
    policyType === "life" ? maturityDateInput : "";
  const maturityAmount =
    policyType === "life" && maturityAmountInput
      ? normalizeMoney(maturityAmountInput)
      : null;

  if (
    !["health", "life", "vehicle", "other"].includes(policyType) ||
    policyName.length < 1 ||
    policyName.length > 160 ||
    companyName.length < 1 ||
    companyName.length > 160 ||
    policyNumber.length > 100 ||
    (coverageInput && !coverageAmount) ||
    !premiumAmount ||
    !["monthly", "quarterly", "half_yearly", "yearly"].includes(
      premiumFrequency
    ) ||
    !isValidDate(startDate) ||
    !paidBeforeTracking ||
    (policyType === "life" &&
      (!isValidDate(maturityDate) ||
        maturityDate <= startDate ||
        !maturityAmount)) ||
    (renewalDate &&
      (!isValidDate(renewalDate) || renewalDate < startDate)) ||
    !["active", "expired"].includes(status) ||
    nomineeDetails.length > 500 ||
    notes.length > 2000
  ) {
    return { error: "Enter valid details for this insurance policy." };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    throw authError;
  }
  if (!user) {
    redirect("/login");
  }

  const { data: updatedPolicy, error } = await supabase
    .from("insurance_policies")
    .update({
      policy_type: policyType,
      policy_name: policyName,
      company_name: companyName,
      policy_number: policyNumber || null,
      coverage_amount: coverageAmount,
      premium_amount: premiumAmount,
      premium_frequency: premiumFrequency,
      start_date: startDate,
      maturity_date: maturityDate || null,
      maturity_amount: maturityAmount,
      paid_before_tracking: paidBeforeTracking,
      renewal_date: renewalDate || null,
      nominee_details: nomineeDetails || null,
      status,
      notes: notes || null,
    })
    .eq("id", policyId)
    .eq("user_id", user.id)
    .is("deleted_at", null)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("Insurance policy update failed", error);
    return { error: "We couldn't update this insurance policy. Please try again." };
  }
  if (!updatedPolicy) {
    return { error: "This insurance policy no longer exists." };
  }

  redirect("/insurance");
}
