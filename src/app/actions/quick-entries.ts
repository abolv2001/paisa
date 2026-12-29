"use server";

import { redirect } from "next/navigation";
import { TRANSACTION_PAYMENT_MODES } from "@/lib/finance/categories";
import { normalizeMoney } from "@/lib/finance/money";
import { createClient } from "@/lib/supabase/server";

export type QuickEntryState = { error?: string };

const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isPaymentMode(value: string): value is keyof typeof TRANSACTION_PAYMENT_MODES {
  return Object.hasOwn(TRANSACTION_PAYMENT_MODES, value);
}

function isPositiveInteger(value: string, max: number) {
  return /^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= max;
}

async function getAuthenticatedClient() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error) {
    throw error;
  }
  if (!user) {
    redirect("/login");
  }
  return { supabase, user };
}

export async function recordSavingsDepositAction(
  _previousState: QuickEntryState,
  formData: FormData
): Promise<QuickEntryState> {
  const accountIdValue = formData.get("accountId");
  const accountNameValue = formData.get("accountName");
  const bankNameValue = formData.get("bankName");
  const accountTypeValue = formData.get("accountType");
  const amountValue = formData.get("amount");
  const dateValue = formData.get("date");
  const modeValue = formData.get("paymentMode");
  const referenceValue = formData.get("reference");
  const notesValue = formData.get("notes");
  const mutationValue = formData.get("clientMutationId");

  if (
    typeof accountIdValue !== "string" ||
    typeof accountNameValue !== "string" ||
    typeof bankNameValue !== "string" ||
    typeof accountTypeValue !== "string" ||
    typeof amountValue !== "string" ||
    typeof dateValue !== "string" ||
    typeof modeValue !== "string" ||
    typeof referenceValue !== "string" ||
    typeof notesValue !== "string" ||
    typeof mutationValue !== "string" ||
    !UUID_V4.test(mutationValue)
  ) {
    return { error: "Complete the deposit fields with valid values." };
  }

  const accountId = accountIdValue.trim();
  const accountName = accountNameValue.trim();
  const bankName = bankNameValue.trim();
  const amount = normalizeMoney(amountValue.trim());
  const reference = referenceValue.trim();
  const notes = notesValue.trim();

  if (!amount) {
    return { error: "Enter a deposit amount greater than zero." };
  }
  if (!isValidDate(dateValue)) {
    return { error: "Choose a valid deposit date." };
  }
  if (!isPaymentMode(modeValue)) {
    return { error: "Choose a valid payment account." };
  }
  if (reference.length > 160 || notes.length > 2000) {
    return { error: "Reference or notes exceed the allowed length." };
  }
  if (accountId && !UUID_V4.test(accountId)) {
    return { error: "Choose a valid savings account." };
  }
  if (
    !accountId &&
    (accountName.length < 1 ||
      accountName.length > 120 ||
      bankName.length > 120 ||
      !["bank", "cash", "other"].includes(accountTypeValue))
  ) {
    return { error: "Enter valid details for the new savings account." };
  }

  const { supabase, user } = await getAuthenticatedClient();
  const { data: duplicate, error: duplicateError } = await supabase
    .from("savings_transactions")
    .select("id")
    .eq("user_id", user.id)
    .eq("client_mutation_id", mutationValue)
    .maybeSingle();

  if (duplicateError) {
    console.error("Savings deposit idempotency check failed", duplicateError);
    return { error: "We couldn't check whether this deposit was already saved." };
  }
  if (duplicate) {
    redirect("/savings/deposit/new?saved=1");
  }

  let resolvedAccountId = accountId;
  let createdAccountId: string | null = null;

  if (accountId) {
    const { data: account, error: accountError } = await supabase
      .from("savings_accounts")
      .select("id")
      .eq("id", accountId)
      .eq("user_id", user.id)
      .eq("status", "active")
      .is("deleted_at", null)
      .maybeSingle();

    if (accountError) {
      console.error("Savings account lookup failed", accountError);
      return { error: "We couldn't verify the selected savings account." };
    }
    if (!account) {
      return { error: "That savings account is unavailable." };
    }
  } else {
    const { data: account, error: accountError } = await supabase
      .from("savings_accounts")
      .insert({
        user_id: user.id,
        account_name: accountName,
        bank_name: bankName || null,
        account_type: accountTypeValue,
        opening_balance: "0.00",
      })
      .select("id")
      .maybeSingle();

    if (accountError || !account) {
      console.error("Savings account creation failed", accountError);
      return { error: "We couldn't create the savings account." };
    }
    resolvedAccountId = account.id;
    createdAccountId = account.id;
  }

  const { error: depositError } = await supabase
    .from("savings_transactions")
    .insert({
      user_id: user.id,
      account_id: resolvedAccountId,
      transaction_type: "deposit",
      amount,
      transaction_date: dateValue,
      payment_mode: modeValue,
      reference: reference || null,
      notes: notes || null,
      client_mutation_id: mutationValue,
    });

  if (depositError) {
    if (createdAccountId) {
      const { error: cleanupError } = await supabase
        .from("savings_accounts")
        .update({ deleted_at: new Date().toISOString() })
        .eq("id", createdAccountId)
        .eq("user_id", user.id);
      if (cleanupError) {
        console.error("Empty savings account cleanup failed", cleanupError);
      }
    }
    if (depositError.code === "23505") {
      redirect("/savings/deposit/new?saved=1");
    }
    console.error("Savings deposit creation failed", depositError);
    return { error: "We couldn't save the deposit. Please try again." };
  }

  redirect("/savings/deposit/new?saved=1");
}

export async function recordMoneyLentAction(
  _previousState: QuickEntryState,
  formData: FormData
): Promise<QuickEntryState> {
  const nameValue = formData.get("personName");
  const contactValue = formData.get("contactNumber");
  const amountValue = formData.get("amount");
  const dateValue = formData.get("lentDate");
  const returnDateValue = formData.get("expectedReturnDate");
  const modeValue = formData.get("paymentMode");
  const notesValue = formData.get("notes");
  const mutationValue = formData.get("clientMutationId");

  if (
    typeof nameValue !== "string" ||
    typeof contactValue !== "string" ||
    typeof amountValue !== "string" ||
    typeof dateValue !== "string" ||
    typeof returnDateValue !== "string" ||
    typeof modeValue !== "string" ||
    typeof notesValue !== "string" ||
    typeof mutationValue !== "string" ||
    !UUID_V4.test(mutationValue)
  ) {
    return { error: "Complete the money lent fields with valid values." };
  }

  const name = nameValue.trim();
  const contactNumber = contactValue.trim();
  const amount = normalizeMoney(amountValue.trim());
  const notes = notesValue.trim();

  if (name.length < 1 || name.length > 120) {
    return { error: "Borrower name must be between 1 and 120 characters." };
  }
  if (contactNumber.length > 32) {
    return { error: "Contact number must be 32 characters or fewer." };
  }
  if (!amount) {
    return { error: "Enter an amount greater than zero." };
  }
  if (!isValidDate(dateValue)) {
    return { error: "Choose a valid lending date." };
  }
  if (
    returnDateValue &&
    (!isValidDate(returnDateValue) || returnDateValue < dateValue)
  ) {
    return { error: "Expected return date must be on or after the lending date." };
  }
  if (!isPaymentMode(modeValue)) {
    return { error: "Choose a valid payment account." };
  }
  if (notes.length > 2000) {
    return { error: "Notes must be 2,000 characters or fewer." };
  }

  const { supabase, user } = await getAuthenticatedClient();
  const { data: duplicate, error: duplicateError } = await supabase
    .from("lending_records")
    .select("id")
    .eq("user_id", user.id)
    .eq("client_mutation_id", mutationValue)
    .maybeSingle();

  if (duplicateError) {
    console.error("Money lent idempotency check failed", duplicateError);
    return { error: "We couldn't check whether this entry was already saved." };
  }
  if (duplicate) {
    redirect("/lending/new?saved=1");
  }

  const { data: person, error: personError } = await supabase
    .from("lending_people")
    .insert({
      user_id: user.id,
      name,
      contact_number: contactNumber || null,
    })
    .select("id")
    .maybeSingle();

  if (personError || !person) {
    console.error("Borrower creation failed", personError);
    return { error: "We couldn't save the borrower details." };
  }

  const { error: lendingError } = await supabase.from("lending_records").insert({
    user_id: user.id,
    person_id: person.id,
    amount_lent: amount,
    lent_date: dateValue,
    expected_return_date: returnDateValue || null,
    payment_mode: modeValue,
    notes: notes || null,
    client_mutation_id: mutationValue,
  });

  if (lendingError) {
    const { error: cleanupError } = await supabase
      .from("lending_people")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", person.id)
      .eq("user_id", user.id);
    if (cleanupError) {
      console.error("Unused borrower cleanup failed", cleanupError);
    }
    if (lendingError.code === "23505") {
      redirect("/lending/new?saved=1");
    }
    console.error("Money lent record creation failed", lendingError);
    return { error: "We couldn't save the money lent record. Please try again." };
  }

  redirect("/lending/new?saved=1");
}

export async function recordInsurancePaymentAction(
  _previousState: QuickEntryState,
  formData: FormData
): Promise<QuickEntryState> {
  const policyIdValue = formData.get("policyId");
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
  const policyNotesValue = formData.get("policyNotes");
  const skipPayment = formData.get("skipPayment") === "1";
  const amountValue = formData.get("amount") ?? "";
  const dateValue = formData.get("paymentDate") ?? "";
  const modeValue = formData.get("paymentMode") ?? "";
  const referenceValue = formData.get("reference") ?? "";
  const mutationValue = formData.get("clientMutationId");

  const values = [
    policyIdValue,
    policyTypeValue,
    policyNameValue,
    companyNameValue,
    policyNumberValue,
    coverageValue,
    premiumValue,
    frequencyValue,
    startDateValue,
    maturityDateValue,
    maturityAmountValue,
    paidBeforeTrackingValue,
    renewalDateValue,
    nomineeValue,
    policyNotesValue,
    amountValue,
    dateValue,
    modeValue,
    referenceValue,
    mutationValue,
  ];
  if (
    values.some((value) => typeof value !== "string") ||
    typeof policyIdValue !== "string" ||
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
    typeof policyNotesValue !== "string" ||
    typeof amountValue !== "string" ||
    typeof dateValue !== "string" ||
    typeof modeValue !== "string" ||
    typeof referenceValue !== "string" ||
    typeof mutationValue !== "string" ||
    !UUID_V4.test(mutationValue)
  ) {
    return { error: "Complete the insurance payment fields with valid values." };
  }

  const policyId = policyIdValue.trim();
  const policyType = policyTypeValue.trim();
  const policyName = policyNameValue.trim();
  const companyName = companyNameValue.trim();
  const policyNumber = policyNumberValue.trim();
  const coverageAmount = coverageValue.trim()
    ? normalizeMoney(coverageValue.trim(), true)
    : null;
  const premiumAmount = normalizeMoney(premiumValue.trim());
  const frequency = frequencyValue.trim();
  const startDate = startDateValue.trim();
  const maturityDate = maturityDateValue.trim();
  const maturityAmount = maturityAmountValue.trim()
    ? normalizeMoney(maturityAmountValue.trim())
    : null;
  const paidBeforeTracking = paidBeforeTrackingValue.trim()
    ? normalizeMoney(paidBeforeTrackingValue.trim(), true)
    : "0.00";
  const renewalDate = renewalDateValue.trim();
  const nomineeDetails = nomineeValue.trim();
  const policyNotes = policyNotesValue.trim();
  const paymentAmountValue = amountValue.trim();
  const paymentDate = dateValue.trim();
  const mode = modeValue.trim();
  const reference = referenceValue.trim();

  if (policyId !== "new" && !UUID_V4.test(policyId)) {
    return { error: "Choose an existing policy or create a new one." };
  }
  if (!(policyId === "new" && skipPayment)) {
    if (!isValidDate(paymentDate)) {
      return { error: "Choose a valid payment date." };
    }
    if (!isPaymentMode(mode)) {
      return { error: "Choose a valid payment account." };
    }
    if (reference.length > 160) {
      return { error: "Reference must be 160 characters or fewer." };
    }
  }
  if (!paidBeforeTracking) {
    return { error: "Enter a valid amount already paid before tracking." };
  }

  if (policyId === "new") {
    if (
      !["health", "life", "vehicle", "other"].includes(policyType) ||
      policyName.length < 1 ||
      policyName.length > 160 ||
      companyName.length < 1 ||
      companyName.length > 160 ||
      policyNumber.length > 100 ||
      (coverageValue.trim() && !coverageAmount) ||
      !premiumAmount ||
      !["monthly", "quarterly", "half_yearly", "yearly"].includes(frequency) ||
      !isValidDate(startDate) ||
      (maturityDate &&
        (!isValidDate(maturityDate) || maturityDate <= startDate)) ||
      (maturityAmountValue.trim() && !maturityAmount) ||
      (policyType === "life" && (!maturityDate || !maturityAmount)) ||
      (renewalDate &&
        (!isValidDate(renewalDate) || renewalDate < startDate)) ||
      nomineeDetails.length > 500 ||
      policyNotes.length > 2000
    ) {
      return { error: "Enter valid details for the new insurance policy." };
    }
  }

  const { supabase, user } = await getAuthenticatedClient();
  const { data: duplicate, error: duplicateError } = await supabase
    .from("insurance_payments")
    .select("id")
    .eq("user_id", user.id)
    .eq("client_mutation_id", mutationValue)
    .maybeSingle();

  if (duplicateError) {
    console.error("Insurance payment idempotency check failed", duplicateError);
    return { error: "We couldn't check whether this payment was already saved." };
  }
  if (duplicate) {
    redirect("/insurance/payments/new?saved=1");
  }

  let resolvedPolicyId = policyId;
  let resolvedPremiumAmount = premiumAmount;
  let createdPolicyId: string | null = null;

  if (policyId === "new") {
    const { data: policy, error: policyError } = await supabase
      .from("insurance_policies")
      .insert({
        user_id: user.id,
        policy_type: policyType,
        policy_name: policyName,
        company_name: companyName,
        policy_number: policyNumber || null,
        coverage_amount: coverageAmount,
        premium_amount: premiumAmount,
        premium_frequency: frequency,
        start_date: startDate,
        maturity_date: policyType === "life" ? maturityDate : null,
        maturity_amount: policyType === "life" ? maturityAmount : null,
        paid_before_tracking: paidBeforeTracking,
        renewal_date: renewalDate || null,
        nominee_details: nomineeDetails || null,
        notes: policyNotes || null,
      })
      .select("id")
      .maybeSingle();

    if (policyError || !policy) {
      console.error("Insurance policy creation failed", policyError);
      return { error: "We couldn't create the insurance policy." };
    }
    if (skipPayment) {
      redirect("/insurance");
    }
    resolvedPolicyId = policy.id;
    resolvedPremiumAmount = premiumAmount;
    createdPolicyId = policy.id;
  } else {
    const { data: policy, error: policyError } = await supabase
      .from("insurance_policies")
      .select("id, premium_amount")
      .eq("id", policyId)
      .eq("user_id", user.id)
      .is("deleted_at", null)
      .maybeSingle();

    if (policyError) {
      console.error("Insurance policy lookup failed", policyError);
      return { error: "We couldn't verify the selected policy." };
    }
    if (!policy) {
      return { error: "That insurance policy is unavailable." };
    }
    resolvedPolicyId = policy.id;
    resolvedPremiumAmount = normalizeMoney(String(policy.premium_amount));
  }

  const amount = paymentAmountValue
    ? normalizeMoney(paymentAmountValue)
    : resolvedPremiumAmount;
  if (!amount) {
    return { error: "Enter a valid insurance payment amount." };
  }

  const { error: paymentError } = await supabase
    .from("insurance_payments")
    .insert({
      user_id: user.id,
      policy_id: resolvedPolicyId,
      amount,
      payment_date: paymentDate,
      payment_mode: mode,
      transaction_reference: reference || null,
      client_mutation_id: mutationValue,
    });

  if (paymentError) {
    if (createdPolicyId) {
      const { error: cleanupError } = await supabase
        .from("insurance_policies")
        .update({ deleted_at: new Date().toISOString() })
        .eq("id", createdPolicyId)
        .eq("user_id", user.id);
      if (cleanupError) {
        console.error("Unused insurance policy cleanup failed", cleanupError);
      }
    }
    if (paymentError.code === "23505") {
      redirect("/insurance/payments/new?saved=1");
    }
    console.error("Insurance payment creation failed", paymentError);
    return { error: "We couldn't save the insurance payment. Please try again." };
  }

  redirect("/insurance/payments/new?saved=1");
}

export async function recordChittyPaymentAction(
  _previousState: QuickEntryState,
  formData: FormData
): Promise<QuickEntryState> {
  const chittyIdValue = formData.get("chittyId");
  const nameValue = formData.get("chittyName");
  const totalAmountValue = formData.get("totalAmount");
  const monthlyInstallmentValue = formData.get("monthlyInstallment");
  const tenureValue = formData.get("totalTenureMonths");
  const startDateValue = formData.get("startDate");
  const endDateValue = formData.get("endDate");
  const dueDayValue = formData.get("dueDay");
  const prizeAmountValue = formData.get("prizeAmount");
  const commissionValue = formData.get("commissionOrDiscount");
  const deductionsValue = formData.get("otherDeductions");
  const chittyNotesValue = formData.get("chittyNotes");
  const skipChittyPayment = formData.get("skipPayment") === "1";
  const amountValue = formData.get("amount") ?? "";
  const paymentDateValue = formData.get("paymentDate") ?? "";
  const modeValue = formData.get("paymentMode") ?? "";
  const referenceValue = formData.get("reference") ?? "";
  const mutationValue = formData.get("clientMutationId");

  const values = [
    chittyIdValue,
    nameValue,
    totalAmountValue,
    monthlyInstallmentValue,
    tenureValue,
    startDateValue,
    endDateValue,
    dueDayValue,
    prizeAmountValue,
    commissionValue,
    deductionsValue,
    chittyNotesValue,
    amountValue,
    paymentDateValue,
    modeValue,
    referenceValue,
    mutationValue,
  ];
  if (
    values.some((value) => typeof value !== "string") ||
    typeof chittyIdValue !== "string" ||
    typeof nameValue !== "string" ||
    typeof totalAmountValue !== "string" ||
    typeof monthlyInstallmentValue !== "string" ||
    typeof tenureValue !== "string" ||
    typeof startDateValue !== "string" ||
    typeof endDateValue !== "string" ||
    typeof dueDayValue !== "string" ||
    typeof prizeAmountValue !== "string" ||
    typeof commissionValue !== "string" ||
    typeof deductionsValue !== "string" ||
    typeof chittyNotesValue !== "string" ||
    typeof amountValue !== "string" ||
    typeof paymentDateValue !== "string" ||
    typeof modeValue !== "string" ||
    typeof referenceValue !== "string" ||
    typeof mutationValue !== "string" ||
    !UUID_V4.test(mutationValue)
  ) {
    return { error: "Complete the chitty payment fields with valid values." };
  }

  const chittyId = chittyIdValue.trim();
  const name = nameValue.trim();
  const totalAmount = normalizeMoney(totalAmountValue.trim());
  const monthlyInstallment = normalizeMoney(monthlyInstallmentValue.trim());
  const tenure = tenureValue.trim();
  const startDate = startDateValue.trim();
  const endDate = endDateValue.trim();
  const dueDay = dueDayValue.trim();
  const prizeAmount = prizeAmountValue.trim()
    ? normalizeMoney(prizeAmountValue.trim(), true)
    : null;
  const commissionOrDiscount = commissionValue.trim()
    ? normalizeMoney(commissionValue.trim(), true)
    : "0.00";
  const otherDeductions = deductionsValue.trim()
    ? normalizeMoney(deductionsValue.trim(), true)
    : "0.00";
  const chittyNotes = chittyNotesValue.trim();
  const paymentAmountValue = amountValue.trim();
  const paymentDate = paymentDateValue.trim();
  const mode = modeValue.trim();
  const reference = referenceValue.trim();

  if (chittyId !== "new" && !UUID_V4.test(chittyId)) {
    return { error: "Choose an existing chitty or create a new one." };
  }
  if (!(chittyId === "new" && skipChittyPayment)) {
    if (!isValidDate(paymentDate)) {
      return { error: "Choose a valid payment date." };
    }
    if (!isPaymentMode(mode)) {
      return { error: "Choose a valid payment account." };
    }
    if (reference.length > 160) {
      return { error: "Reference must be 160 characters or fewer." };
    }
  }

  if (chittyId === "new") {
    if (
      name.length < 1 ||
      name.length > 120 ||
      !totalAmount ||
      !monthlyInstallment ||
      !isPositiveInteger(tenure, 1200) ||
      !isValidDate(startDate) ||
      !isValidDate(endDate) ||
      endDate < startDate ||
      !isPositiveInteger(dueDay, 31) ||
      (prizeAmountValue.trim() && !prizeAmount) ||
      !commissionOrDiscount ||
      !otherDeductions ||
      chittyNotes.length > 2000
    ) {
      return { error: "Enter valid details for the new chitty." };
    }
  }

  const { supabase, user } = await getAuthenticatedClient();
  const { data: duplicate, error: duplicateError } = await supabase
    .from("chitty_payments")
    .select("id")
    .eq("user_id", user.id)
    .eq("client_mutation_id", mutationValue)
    .maybeSingle();

  if (duplicateError) {
    console.error("Chitty payment idempotency check failed", duplicateError);
    return { error: "We couldn't check whether this payment was already saved." };
  }
  if (duplicate) {
    redirect("/chitties/payments/new?saved=1");
  }

  let resolvedChittyId = chittyId;
  let resolvedInstallment = monthlyInstallment;
  let createdChittyId: string | null = null;

  if (chittyId === "new") {
    const { data: chitty, error: chittyError } = await supabase
      .from("chitties")
      .insert({
        user_id: user.id,
        name,
        total_amount: totalAmount,
        monthly_installment: monthlyInstallment,
        total_tenure_months: Number(tenure),
        start_date: startDate,
        end_date: endDate,
        due_day: Number(dueDay),
        prize_amount: prizeAmount,
        commission_or_discount: commissionOrDiscount,
        other_deductions: otherDeductions,
        notes: chittyNotes || null,
      })
      .select("id")
      .maybeSingle();

    if (chittyError || !chitty) {
      console.error("Chitty creation failed", chittyError);
      return { error: "We couldn't create the chitty." };
    }
    if (skipChittyPayment) {
      redirect("/chitties");
    }
    resolvedChittyId = chitty.id;
    resolvedInstallment = monthlyInstallment;
    createdChittyId = chitty.id;
  } else {
    const { data: chitty, error: chittyError } = await supabase
      .from("chitties")
      .select("id, monthly_installment, status")
      .eq("id", chittyId)
      .eq("user_id", user.id)
      .is("deleted_at", null)
      .maybeSingle();

    if (chittyError) {
      console.error("Chitty lookup failed", chittyError);
      return { error: "We couldn't verify the selected chitty." };
    }
    if (!chitty || chitty.status === "completed") {
      return { error: "That chitty is unavailable or already completed." };
    }
    resolvedChittyId = chitty.id;
    resolvedInstallment = normalizeMoney(String(chitty.monthly_installment));
  }

  const amount = paymentAmountValue
    ? normalizeMoney(paymentAmountValue)
    : resolvedInstallment;
  if (!amount) {
    return { error: "Enter a valid chitty payment amount." };
  }

  const { error: paymentError } = await supabase.from("chitty_payments").insert({
    user_id: user.id,
    chitty_id: resolvedChittyId,
    amount,
    payment_date: paymentDate,
    payment_mode: mode,
    transaction_reference: reference || null,
    payment_status: "paid",
    client_mutation_id: mutationValue,
  });

  if (paymentError) {
    if (createdChittyId) {
      const { error: cleanupError } = await supabase
        .from("chitties")
        .update({ deleted_at: new Date().toISOString() })
        .eq("id", createdChittyId)
        .eq("user_id", user.id);
      if (cleanupError) {
        console.error("Unused chitty cleanup failed", cleanupError);
      }
    }
    if (paymentError.code === "23505") {
      redirect("/chitties/payments/new?saved=1");
    }
    console.error("Chitty payment creation failed", paymentError);
    return { error: "We couldn't save the chitty payment. Please try again." };
  }

  redirect("/chitties/payments/new?saved=1");
}
