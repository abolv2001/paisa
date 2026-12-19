"use server";

import { redirect } from "next/navigation";
import { TRANSACTION_PAYMENT_MODES } from "@/lib/finance/categories";
import {
  calculateEmi,
  calculateLoanPaymentSplit,
  normalizeAnnualRate,
  type LoanInterestMethod,
} from "@/lib/finance/loan-calculations";
import { moneyToPaise, normalizeMoney } from "@/lib/finance/money";
import { createClient } from "@/lib/supabase/server";

export type LoanFormState = { error?: string };

const LOAN_TYPES = [
  "personal",
  "vehicle",
  "home",
  "gold",
  "credit_card",
  "friends_family",
  "bank",
  "other",
] as const;
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isPositiveInteger(value: string, max: number) {
  return /^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= max;
}

function isLoanPaymentMode(
  value: string
): value is keyof typeof TRANSACTION_PAYMENT_MODES {
  return Object.hasOwn(TRANSACTION_PAYMENT_MODES, value);
}

function hasOnlyStringValues<T extends Record<string, unknown>>(
  values: T
): values is T & { [Key in keyof T]: string } {
  return Object.values(values).every((value) => typeof value === "string");
}

function parseLoanFields(formData: FormData) {
  const values = {
    loanType: formData.get("loanType"),
    lenderName: formData.get("lenderName"),
    accountNumber: formData.get("accountNumber"),
    startDate: formData.get("startDate"),
    principal: formData.get("principal"),
    annualRate: formData.get("annualRate"),
    interestMethod: formData.get("interestMethod"),
    emiAmount: formData.get("emiAmount"),
    dueDay: formData.get("dueDay"),
    tenure: formData.get("tenure"),
    remainingTenure: formData.get("remainingTenure"),
    endDate: formData.get("endDate"),
    processingFees: formData.get("processingFees"),
    otherCharges: formData.get("otherCharges"),
    notes: formData.get("notes"),
    clientMutationId: formData.get("clientMutationId"),
  };

  if (!hasOnlyStringValues(values)) {
    return { error: "Complete each field with a valid value." } as const;
  }

  const {
    loanType,
    lenderName: lenderNameValue,
    accountNumber: accountNumberValue,
    startDate,
    principal: principalValue,
    annualRate: annualRateValue,
    interestMethod: interestMethodValue,
    emiAmount: emiAmountValue,
    dueDay: dueDayValue,
    tenure: tenureValue,
    remainingTenure: remainingTenureValue,
    endDate: endDateValue,
    processingFees: processingFeesValue,
    otherCharges: otherChargesValue,
    notes: notesValue,
    clientMutationId,
  } = values;

  const lenderName = lenderNameValue.trim();
  const accountNumber = accountNumberValue.trim();
  const notes = notesValue.trim();
  const principal = normalizeMoney(principalValue.trim());
  const annualRate = normalizeAnnualRate(annualRateValue.trim());
  const emiOverride = emiAmountValue.trim()
    ? normalizeMoney(emiAmountValue.trim())
    : null;
  const processingFees = processingFeesValue.trim()
    ? normalizeMoney(processingFeesValue.trim(), true)
    : "0.00";
  const otherCharges = otherChargesValue.trim()
    ? normalizeMoney(otherChargesValue.trim(), true)
    : "0.00";

  if (!LOAN_TYPES.includes(loanType as (typeof LOAN_TYPES)[number])) {
    return { error: "Choose a valid loan type." } as const;
  }
  if (lenderName.length < 1 || lenderName.length > 160) {
    return { error: "Lender name must be between 1 and 160 characters." } as const;
  }
  if (accountNumber.length > 80) {
    return { error: "Account or reference number must be 80 characters or fewer." } as const;
  }
  if (!isValidDate(startDate)) {
    return { error: "Choose a valid loan start date." } as const;
  }
  if (!principal) {
    return { error: "Enter a principal amount greater than zero." } as const;
  }
  if (!annualRate) {
    return { error: "Enter an annual interest rate from 0 to 100% (up to 4 decimals)." } as const;
  }
  if (
    interestMethodValue !== "flat" &&
    interestMethodValue !== "reducing_balance"
  ) {
    return { error: "Choose a valid interest calculation method." } as const;
  }
  if (!isPositiveInteger(tenureValue, 1200)) {
    return { error: "Loan term must be between 1 and 1,200 months." } as const;
  }
  if (
    remainingTenureValue &&
    (!/^\d+$/.test(remainingTenureValue) ||
      Number(remainingTenureValue) < 0 ||
      Number(remainingTenureValue) > 1200 ||
      Number(remainingTenureValue) > Number(tenureValue))
  ) {
    return { error: "Remaining months must be no greater than the original term." } as const;
  }
  if (dueDayValue && !isPositiveInteger(dueDayValue, 31)) {
    return { error: "EMI due day must be between 1 and 31." } as const;
  }
  if (
    endDateValue &&
    (!isValidDate(endDateValue) || endDateValue < startDate)
  ) {
    return { error: "End date must be valid and on or after the start date." } as const;
  }
  if (!processingFees || !otherCharges) {
    return { error: "Fees and charges must be zero or a valid amount." } as const;
  }
  if (notes.length > 2000) {
    return { error: "Notes must be 2,000 characters or fewer." } as const;
  }
  if (!UUID_V4.test(clientMutationId)) {
    return { error: "Refresh the page and submit the loan again." } as const;
  }

  const interestMethod = interestMethodValue as LoanInterestMethod;
  const calculatedEmi = calculateEmi(
    principal,
    annualRate,
    Number(tenureValue),
    interestMethod
  );
  const emiAmountCandidate = emiOverride ?? calculatedEmi;
  const emiAmount = emiAmountCandidate
    ? normalizeMoney(emiAmountCandidate)
    : null;
  if (!emiAmount) {
    return { error: "We couldn't calculate the EMI. Check the loan details." } as const;
  }

  return {
    values: {
      loan_type: loanType,
      lender_name: lenderName,
      account_number: accountNumber || null,
      start_date: startDate,
      principal_amount: principal,
      annual_interest_rate: annualRate,
      interest_method: interestMethod,
      emi_amount: emiAmount,
      emi_due_day: dueDayValue ? Number(dueDayValue) : null,
      total_tenure_months: Number(tenureValue),
      remaining_tenure_months: remainingTenureValue
        ? Number(remainingTenureValue)
        : Number(tenureValue),
      end_date: endDateValue || null,
      processing_fees: processingFees,
      other_charges: otherCharges,
      notes: notes || null,
      client_mutation_id: clientMutationId,
    },
  } as const;
}

export async function createLoanAction(
  _previousState: LoanFormState,
  formData: FormData
): Promise<LoanFormState> {
  const parsed = parseLoanFields(formData);
  if ("error" in parsed) {
    return { error: parsed.error };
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

  const { data: duplicate, error: duplicateError } = await supabase
    .from("loans")
    .select("id")
    .eq("client_mutation_id", parsed.values.client_mutation_id)
    .maybeSingle();

  if (duplicateError?.code === "42703") {
    console.warn("Loan idempotency column is not installed yet.");
  } else if (duplicateError) {
    console.error("Loan idempotency check failed", duplicateError);
    return { error: duplicateError.message || "We couldn't check whether this loan was already saved." };
  }
  if (!duplicateError && duplicate) {
    redirect("/loans");
  }

  const values = parsed.values;
  const valuesWithoutMutationId = {
    loan_type: values.loan_type,
    lender_name: values.lender_name,
    account_number: values.account_number,
    start_date: values.start_date,
    principal_amount: values.principal_amount,
    annual_interest_rate: values.annual_interest_rate,
    interest_method: values.interest_method,
    emi_amount: values.emi_amount,
    emi_due_day: values.emi_due_day,
    total_tenure_months: values.total_tenure_months,
    remaining_tenure_months: values.remaining_tenure_months,
    end_date: values.end_date,
    processing_fees: values.processing_fees,
    other_charges: values.other_charges,
    notes: values.notes,
  };

  const { error } = duplicateError?.code === "42703"
    ? await supabase.from("loans").insert({
        user_id: user.id,
        ...valuesWithoutMutationId,
      })
    : await supabase.from("loans").insert({
        user_id: user.id,
        ...parsed.values,
      });

  if (error?.code === "23505") {
    redirect("/loans");
  }
  if (error) {
    console.error("Loan creation failed", error);
    return { error: "We couldn't save this loan. Please try again." };
  }

  redirect("/loans");
}

export async function updateLoanAction(
  loanId: string,
  _previousState: LoanFormState,
  formData: FormData
): Promise<LoanFormState> {
  if (!UUID_V4.test(loanId)) {
    return { error: "This loan could not be found." };
  }

  const parsed = parseLoanFields(formData);
  if ("error" in parsed) {
    return { error: parsed.error };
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

  const loanValues = {
    loan_type: parsed.values.loan_type,
    lender_name: parsed.values.lender_name,
    account_number: parsed.values.account_number,
    start_date: parsed.values.start_date,
    principal_amount: parsed.values.principal_amount,
    annual_interest_rate: parsed.values.annual_interest_rate,
    interest_method: parsed.values.interest_method,
    emi_amount: parsed.values.emi_amount,
    emi_due_day: parsed.values.emi_due_day,
    total_tenure_months: parsed.values.total_tenure_months,
    remaining_tenure_months: parsed.values.remaining_tenure_months,
    end_date: parsed.values.end_date,
    processing_fees: parsed.values.processing_fees,
    other_charges: parsed.values.other_charges,
    notes: parsed.values.notes,
  };
  const status = String(loanValues.remaining_tenure_months) === "0" ? "closed" : "active";

  const { data: updatedLoan, error } = await supabase
    .from("loans")
    .update({ ...loanValues, status })
    .eq("id", loanId)
    .eq("user_id", user.id)
    .is("deleted_at", null)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("Loan update failed", {
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
    });
    return { error: error.message || "We couldn't update this loan. Please try again." };
  }
  if (!updatedLoan) {
    return { error: "This loan no longer exists." };
  }

  redirect(`/loans/${loanId}`);
}

export async function createLoanPaymentAction(
  loanId: string,
  _previousState: LoanFormState,
  formData: FormData
): Promise<LoanFormState> {
  const amountValue = formData.get("amount");
  const dateValue = formData.get("paymentDate");
  const modeValue = formData.get("paymentMode");
  const remarksValue = formData.get("remarks");
  const mutationValue = formData.get("clientMutationId");

  if (
    typeof amountValue !== "string" ||
    typeof dateValue !== "string" ||
    typeof modeValue !== "string" ||
    typeof remarksValue !== "string" ||
    typeof mutationValue !== "string" ||
    !UUID_V4.test(loanId)
  ) {
    return { error: "Complete the repayment fields with valid values." };
  }

  const amount = normalizeMoney(amountValue.trim());
  const remarks = remarksValue.trim();

  if (!amount) {
    return { error: "Enter a repayment amount greater than zero." };
  }
  if (!isValidDate(dateValue)) {
    return { error: "Choose a valid payment date." };
  }
  if (!isLoanPaymentMode(modeValue)) {
    return { error: "Choose a valid payment account." };
  }
  if (remarks.length > 160) {
    return { error: "Remarks must be 160 characters or fewer." };
  }
  if (!UUID_V4.test(mutationValue)) {
    return { error: "Refresh the page and submit the payment again." };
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

  const { data: duplicate, error: duplicateError } = await supabase
    .from("loan_payments")
    .select("id")
    .eq("client_mutation_id", mutationValue)
    .maybeSingle();

  if (duplicateError?.code === "42703") {
    console.warn("Loan payment idempotency column is not installed yet.");
  } else if (duplicateError) {
    console.error("Loan payment idempotency check failed", duplicateError);
    return { error: duplicateError.message || "We couldn't check whether this payment was already saved." };
  }
  if (!duplicateError && duplicate) {
    redirect(`/loans/${loanId}`);
  }

  const { data: loan, error: loanError } = await supabase
    .from("loans")
    .select("id, status, principal_amount, annual_interest_rate, interest_method")
    .eq("id", loanId)
    .eq("user_id", user.id)
    .is("deleted_at", null)
    .maybeSingle();

  if (loanError) {
    console.error("Loan lookup failed before payment", loanError);
    return { error: "We couldn't verify this loan. Please try again." };
  }
  if (!loan || loan.status === "closed") {
    return { error: "This loan is unavailable or already closed." };
  }

  const { data: balance, error: balanceError } = await supabase
    .from("loan_balances")
    .select("outstanding_balance")
    .eq("id", loanId)
    .maybeSingle();

  if (balanceError) {
    console.error("Loan balance lookup failed before payment", balanceError);
    return { error: "We couldn't verify the loan balance. Please try again." };
  }
  const balancePaise = balance
    ? moneyToPaise(String(balance.outstanding_balance))
    : null;
  if (!balance || balancePaise === null || balancePaise <= BigInt("0")) {
    return { error: "This loan has no outstanding balance." };
  }

  const split = calculateLoanPaymentSplit(
    amount,
    String(balance.outstanding_balance),
    String(loan.principal_amount),
    loan.annual_interest_rate === null
      ? null
      : String(loan.annual_interest_rate),
    loan.interest_method
  );
  if (!split) {
    return {
      error:
        "That amount must cover this period's interest and cannot repay more than the outstanding principal.",
    };
  }

  const paymentValues = {
    user_id: user.id,
    loan_id: loanId,
    amount,
    principal_paid: split.principalPaid,
    interest_paid: split.interestPaid,
    payment_date: dateValue,
    payment_mode: modeValue,
    transaction_reference: remarks || null,
    payment_status: "paid",
  };
  const { error } = duplicateError?.code === "42703"
    ? await supabase.from("loan_payments").insert(paymentValues)
    : await supabase.from("loan_payments").insert({
        ...paymentValues,
        client_mutation_id: mutationValue,
      });

  if (error?.code === "23505") {
    redirect(`/loans/${loanId}`);
  }
  if (error) {
    console.error("Loan payment creation failed", error);
    return { error: error.message || "We couldn't save this payment. Please try again." };
  }

  redirect(`/loans/${loanId}`);
}
