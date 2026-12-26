"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { TRANSACTION_PAYMENT_MODES } from "@/lib/finance/categories";
import { moneyToPaise, normalizeMoney, sumMoneyAmounts } from "@/lib/finance/money";
import { createClient } from "@/lib/supabase/server";

export type LendingRepaymentFormState = { error?: string };

const UUID =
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

export async function recordLendingRepaymentAction(
  lendingRecordId: string,
  _previousState: LendingRepaymentFormState,
  formData: FormData
): Promise<LendingRepaymentFormState> {
  if (!UUID.test(lendingRecordId)) {
    return { error: "This lending record could not be found." };
  }

  const amountValue = formData.get("amount");
  const dateValue = formData.get("paymentDate");
  const modeValue = formData.get("paymentMode");
  const referenceValue = formData.get("reference");
  const mutationValue = formData.get("clientMutationId");

  if (
    typeof amountValue !== "string" ||
    typeof dateValue !== "string" ||
    typeof modeValue !== "string" ||
    typeof referenceValue !== "string" ||
    typeof mutationValue !== "string" ||
    !UUID.test(mutationValue)
  ) {
    return { error: "Complete the repayment fields with valid values." };
  }

  const amount = normalizeMoney(amountValue.trim());
  const paymentDate = dateValue.trim();
  const paymentMode = modeValue.trim();
  const reference = referenceValue.trim();

  if (!amount) {
    return { error: "Enter a repayment amount greater than zero." };
  }
  if (!isValidDate(paymentDate)) {
    return { error: "Choose a valid repayment date." };
  }
  if (!isPaymentMode(paymentMode)) {
    return { error: "Choose a valid payment account." };
  }
  if (reference.length > 160) {
    return { error: "Reference must be 160 characters or fewer." };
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
    .from("lending_repayments")
    .select("id")
    .eq("user_id", user.id)
    .eq("client_mutation_id", mutationValue)
    .maybeSingle();

  if (duplicateError) {
    console.error("Lending repayment idempotency check failed", duplicateError);
    return { error: "We couldn't check whether this repayment was already saved." };
  }
  if (duplicate) {
    redirect("/lending");
  }

  const { data: record, error: recordError } = await supabase
    .from("lending_records")
    .select("id, amount_lent, person_id")
    .eq("id", lendingRecordId)
    .eq("user_id", user.id)
    .is("deleted_at", null)
    .maybeSingle();

  if (recordError) {
    console.error("Lending record lookup failed before repayment", recordError);
    return { error: "We couldn't verify this lending record." };
  }
  if (!record) {
    return { error: "This lending record is unavailable." };
  }

  const { data: repayments, error: repaymentsError } = await supabase
    .from("lending_repayments")
    .select("amount_received")
    .eq("user_id", user.id)
    .eq("lending_record_id", lendingRecordId)
    .is("deleted_at", null);

  if (repaymentsError) {
    console.error("Lending repayments lookup failed", repaymentsError);
    return { error: "We couldn't verify the remaining amount." };
  }

  const receivedAmount = sumMoneyAmounts(
    (repayments ?? []).map((repayment) => repayment.amount_received)
  );
  const amountLentPaise = moneyToPaise(String(record.amount_lent));
  const amountReceivedPaise = moneyToPaise(receivedAmount);
  const repaymentPaise = moneyToPaise(amount);

  if (
    amountLentPaise === null ||
    amountReceivedPaise === null ||
    repaymentPaise === null
  ) {
    throw new Error("Cannot calculate a lending repayment from invalid amounts.");
  }
  if (repaymentPaise > amountLentPaise - amountReceivedPaise) {
    return { error: "Repayment cannot be greater than the remaining amount." };
  }

  const { error: insertError } = await supabase
    .from("lending_repayments")
    .insert({
      user_id: user.id,
      lending_record_id: lendingRecordId,
      amount_received: amount,
      payment_date: paymentDate,
      payment_mode: paymentMode,
      transaction_reference: reference || null,
      client_mutation_id: mutationValue,
    });

  if (insertError?.code === "23514") {
    if (insertError.message?.includes("payment_mode")) {
      return {
        error:
          "This payment account is not enabled in Supabase yet. Run migration 20261221170000_lending_repayments_and_policy_edits.sql in Supabase SQL Editor.",
      };
    }
    return { error: "Repayment cannot be greater than the remaining amount." };
  }
  if (insertError?.code === "23505") {
    redirect("/lending");
  }
  if (insertError) {
    console.error("Lending repayment creation failed", insertError);
    return { error: "We couldn't save this repayment. Please try again." };
  }

  // Also record the repayment as an Income transaction in finance_transactions
  const { data: person } = await supabase
    .from("lending_people")
    .select("name")
    .eq("id", record.person_id)
    .eq("user_id", user.id)
    .maybeSingle();

  const personName = person?.name ?? "Borrower";

  const { data: incomeCategories } = await supabase
    .from("finance_categories")
    .select("id, name")
    .eq("user_id", user.id)
    .eq("category_type", "income")
    .is("deleted_at", null);

  let categoryId = (incomeCategories ?? []).find(
    (c) => c.name.toLowerCase() === "lending repayment"
  )?.id;

  if (!categoryId) {
    const { data: createdCat } = await supabase
      .from("finance_categories")
      .insert({
        user_id: user.id,
        category_type: "income",
        name: "Lending Repayment",
      })
      .select("id")
      .maybeSingle();
    categoryId = createdCat?.id;
  }

  if (categoryId) {
    await supabase.from("finance_transactions").insert({
      user_id: user.id,
      category_id: categoryId,
      transaction_type: "income",
      description: `Repayment from ${personName}`,
      amount,
      transaction_date: paymentDate,
      payment_mode: paymentMode,
      notes: reference || null,
      client_mutation_id: mutationValue,
    });
  }

  revalidatePath("/lending");
  revalidatePath("/transactions");
  revalidatePath("/reports");
  redirect("/lending");
}
