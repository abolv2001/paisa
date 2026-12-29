"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { TRANSACTION_PAYMENT_MODES } from "@/lib/finance/categories";
import { moneyToPaise, normalizeMoney } from "@/lib/finance/money";
import { getDefaultUpcomingMonth } from "@/lib/finance/upcoming";
import { createClient } from "@/lib/supabase/server";

export type CreditFormState = {
  error?: string;
};

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isPaymentMode(
  value: string
): value is keyof typeof TRANSACTION_PAYMENT_MODES {
  return Object.hasOwn(TRANSACTION_PAYMENT_MODES, value);
}

async function ensureFinanceCategory(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  categoryType: "income" | "expense",
  name: string
) {
  const { data: categories } = await supabase
    .from("finance_categories")
    .select("id, name")
    .eq("user_id", userId)
    .eq("category_type", categoryType)
    .is("deleted_at", null);

  const existing = (categories ?? []).find(
    (c) => c.name.toLowerCase() === name.toLowerCase()
  );
  if (existing) return existing.id;

  const { data: created } = await supabase
    .from("finance_categories")
    .insert({
      user_id: userId,
      category_type: categoryType,
      name,
    })
    .select("id")
    .maybeSingle();

  return created?.id ?? null;
}

export async function createMoneyCreditAction(
  _previousState: CreditFormState,
  formData: FormData
): Promise<CreditFormState> {
  const personNameValue = formData.get("personName");
  const amountValue = formData.get("amount");
  const creditDateValue = formData.get("creditDate");
  const dueDateValue = formData.get("dueDate");
  const paymentModeValue = formData.get("paymentMode");
  const purposeValue = formData.get("purpose");
  const notesValue = formData.get("notes");
  const mutationValue = formData.get("clientMutationId");

  if (
    typeof personNameValue !== "string" ||
    typeof amountValue !== "string" ||
    typeof creditDateValue !== "string" ||
    typeof dueDateValue !== "string" ||
    typeof paymentModeValue !== "string" ||
    typeof purposeValue !== "string" ||
    typeof notesValue !== "string" ||
    typeof mutationValue !== "string" ||
    !UUID.test(mutationValue)
  ) {
    return { error: "Complete each required field with a valid value." };
  }

  const personName = personNameValue.trim();
  const amount = normalizeMoney(amountValue.trim());
  const creditDate = creditDateValue.trim();
  const dueDate = dueDateValue.trim();
  const paymentMode = paymentModeValue.trim().toLowerCase();
  const purpose = purposeValue.trim();
  const notes = notesValue.trim();

  if (personName.length < 1 || personName.length > 120) {
    return { error: "Name must be between 1 and 120 characters." };
  }
  if (!amount) {
    return { error: "Enter a valid amount greater than zero." };
  }
  if (!isValidDate(creditDate)) {
    return { error: "Choose a valid borrowed date." };
  }
  if (dueDate && !isValidDate(dueDate)) {
    return { error: "Choose a valid return date." };
  }
  if (!isPaymentMode(paymentMode)) {
    return { error: "Choose a valid account." };
  }
  if (purpose.length < 1 || purpose.length > 200) {
    return { error: "Purpose must be between 1 and 200 characters." };
  }
  if (notes.length > 2000) {
    return { error: "Notes must be 2,000 characters or fewer." };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) throw authError;
  if (!user) redirect("/login?next=%2Fcredit%2Fnew");

  const { data: duplicate } = await supabase
    .from("money_credits")
    .select("id")
    .eq("user_id", user.id)
    .eq("client_mutation_id", mutationValue)
    .maybeSingle();

  if (duplicate) {
    redirect("/credit");
  }

  const { error: insertError } = await supabase.from("money_credits").insert({
    user_id: user.id,
    person_name: personName,
    amount,
    credit_date: creditDate,
    due_date: dueDate || null,
    payment_mode: paymentMode,
    purpose,
    notes: notes || null,
    client_mutation_id: mutationValue,
  });

  if (insertError?.code === "23505") {
    redirect("/credit");
  }
  if (insertError) {
    console.error("Money credit creation failed", insertError);
    return {
      error:
        "Could not save money credit. Ensure the money_credits SQL migration has been applied.",
    };
  }

  // Record as Income into the selected account in finance_transactions
  const categoryId = await ensureFinanceCategory(
    supabase,
    user.id,
    "income",
    "Money Credit"
  );
  if (categoryId) {
    await supabase.from("finance_transactions").insert({
      user_id: user.id,
      category_id: categoryId,
      transaction_type: "income",
      description: `Credit from ${personName} (${purpose})`.slice(0, 200),
      amount,
      transaction_date: creditDate,
      payment_mode: paymentMode,
      notes: notes || null,
      client_mutation_id: mutationValue,
    });
  }

  // Also add to Upcoming Payments so it appears in the monthly mandatory payment checklist
  const targetMonth = dueDate ? dueDate.slice(0, 7) : getDefaultUpcomingMonth();
  await supabase.from("upcoming_payments").insert({
    user_id: user.id,
    target_month: targetMonth,
    purpose: `Credit return - ${personName}`.slice(0, 200),
    category: "Debt Return",
    planned_amount: amount,
    paid_amount: "0.00",
    due_date: dueDate || null,
    status: "pending",
    notes: purpose,
  });

  revalidatePath("/credit");
  revalidatePath("/upcoming");
  revalidatePath("/transactions");
  revalidatePath("/reports");
  redirect("/credit");
}

export async function updateMoneyCreditAction(
  creditId: string,
  _previousState: CreditFormState,
  formData: FormData
): Promise<CreditFormState> {
  if (!UUID.test(creditId)) {
    return { error: "This credit record could not be found." };
  }

  const personNameValue = formData.get("personName");
  const amountValue = formData.get("amount");
  const creditDateValue = formData.get("creditDate");
  const dueDateValue = formData.get("dueDate");
  const paymentModeValue = formData.get("paymentMode");
  const purposeValue = formData.get("purpose");
  const notesValue = formData.get("notes");

  if (
    typeof personNameValue !== "string" ||
    typeof amountValue !== "string" ||
    typeof creditDateValue !== "string" ||
    typeof dueDateValue !== "string" ||
    typeof paymentModeValue !== "string" ||
    typeof purposeValue !== "string" ||
    typeof notesValue !== "string"
  ) {
    return { error: "Complete each required field with a valid value." };
  }

  const personName = personNameValue.trim();
  const amount = normalizeMoney(amountValue.trim());
  const creditDate = creditDateValue.trim();
  const dueDate = dueDateValue.trim();
  const paymentMode = paymentModeValue.trim().toLowerCase();
  const purpose = purposeValue.trim();
  const notes = notesValue.trim();

  if (personName.length < 1 || personName.length > 120) {
    return { error: "Name must be between 1 and 120 characters." };
  }
  if (!amount) {
    return { error: "Enter a valid amount greater than zero." };
  }
  if (!isValidDate(creditDate)) {
    return { error: "Choose a valid borrowed date." };
  }
  if (dueDate && !isValidDate(dueDate)) {
    return { error: "Choose a valid return date." };
  }
  if (!isPaymentMode(paymentMode)) {
    return { error: "Choose a valid account." };
  }
  if (purpose.length < 1 || purpose.length > 200) {
    return { error: "Purpose must be between 1 and 200 characters." };
  }
  if (notes.length > 2000) {
    return { error: "Notes must be 2,000 characters or fewer." };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) throw authError;
  if (!user) redirect("/login");

  const { data: existing, error: fetchError } = await supabase
    .from("money_credits")
    .select("id, client_mutation_id")
    .eq("id", creditId)
    .eq("user_id", user.id)
    .is("deleted_at", null)
    .maybeSingle();

  if (fetchError || !existing) {
    return { error: "This credit record could not be found." };
  }

  const { error: updateError } = await supabase
    .from("money_credits")
    .update({
      person_name: personName,
      amount,
      credit_date: creditDate,
      due_date: dueDate || null,
      payment_mode: paymentMode,
      purpose,
      notes: notes || null,
    })
    .eq("id", creditId)
    .eq("user_id", user.id)
    .is("deleted_at", null);

  if (updateError) {
    return { error: "Could not update money credit. Please try again." };
  }

  if (existing.client_mutation_id) {
    await supabase
      .from("finance_transactions")
      .update({
        description: `Credit from ${personName} (${purpose})`.slice(0, 200),
        amount,
        transaction_date: creditDate,
        payment_mode: paymentMode,
        notes: notes || null,
      })
      .eq("user_id", user.id)
      .eq("client_mutation_id", existing.client_mutation_id)
      .eq("transaction_type", "income")
      .is("deleted_at", null);
  }

  revalidatePath("/credit");
  revalidatePath("/transactions");
  revalidatePath("/reports");
  redirect("/credit");
}

export async function deleteMoneyCreditAction(creditId: string) {
  if (!UUID.test(creditId)) {
    return;
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: existing } = await supabase
    .from("money_credits")
    .select("id, client_mutation_id")
    .eq("id", creditId)
    .eq("user_id", user.id)
    .is("deleted_at", null)
    .maybeSingle();

  if (!existing) {
    redirect("/credit");
  }

  const now = new Date().toISOString();
  await supabase
    .from("money_credits")
    .update({ deleted_at: now })
    .eq("id", creditId)
    .eq("user_id", user.id);

  if (existing.client_mutation_id) {
    await supabase
      .from("finance_transactions")
      .update({ deleted_at: now })
      .eq("user_id", user.id)
      .eq("client_mutation_id", existing.client_mutation_id)
      .eq("transaction_type", "income");
  }

  revalidatePath("/credit");
  revalidatePath("/transactions");
  revalidatePath("/reports");
  redirect("/credit");
}

export async function recordCreditRepaymentAction(
  creditId: string,
  _previousState: CreditFormState,
  formData: FormData
): Promise<CreditFormState> {
  if (!UUID.test(creditId)) {
    return { error: "This credit record could not be found." };
  }

  const amountValue = formData.get("amount");
  const dateValue = formData.get("paymentDate");
  const modeValue = formData.get("paymentMode");
  const notesValue = formData.get("notes");
  const mutationValue = formData.get("clientMutationId");

  if (
    typeof amountValue !== "string" ||
    typeof dateValue !== "string" ||
    typeof modeValue !== "string" ||
    typeof notesValue !== "string" ||
    typeof mutationValue !== "string" ||
    !UUID.test(mutationValue)
  ) {
    return { error: "Complete the return fields with valid values." };
  }

  const amount = normalizeMoney(amountValue.trim());
  const paymentDate = dateValue.trim();
  const paymentMode = modeValue.trim().toLowerCase();
  const notes = notesValue.trim();

  if (!amount) {
    return { error: "Enter a return amount greater than zero." };
  }
  if (!isValidDate(paymentDate)) {
    return { error: "Choose a valid return date." };
  }
  if (!isPaymentMode(paymentMode)) {
    return { error: "Choose a valid payment account." };
  }
  if (notes.length > 500) {
    return { error: "Notes must be 500 characters or fewer." };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) throw authError;
  if (!user) redirect("/login");

  const { data: duplicate } = await supabase
    .from("money_credit_repayments")
    .select("id")
    .eq("user_id", user.id)
    .eq("client_mutation_id", mutationValue)
    .maybeSingle();

  if (duplicate) {
    redirect("/credit");
  }

  const { data: credit } = await supabase
    .from("money_credits")
    .select("id, person_name, amount")
    .eq("id", creditId)
    .eq("user_id", user.id)
    .is("deleted_at", null)
    .maybeSingle();

  if (!credit) {
    return { error: "This credit record is unavailable." };
  }

  const { data: existingReps } = await supabase
    .from("money_credit_repayments")
    .select("amount_paid")
    .eq("credit_id", creditId)
    .eq("user_id", user.id)
    .is("deleted_at", null);

  let paidSoFar = BigInt("0");
  for (const r of existingReps ?? []) {
    paidSoFar += moneyToPaise(String(r.amount_paid)) ?? BigInt("0");
  }
  const totalPaise = moneyToPaise(String(credit.amount)) ?? BigInt("0");
  const returnPaise = moneyToPaise(amount) ?? BigInt("0");

  if (returnPaise > totalPaise - paidSoFar) {
    return { error: "Return amount cannot exceed the remaining balance." };
  }

  const { error: insertError } = await supabase
    .from("money_credit_repayments")
    .insert({
      user_id: user.id,
      credit_id: creditId,
      amount_paid: amount,
      payment_date: paymentDate,
      payment_mode: paymentMode,
      notes: notes || null,
      client_mutation_id: mutationValue,
    });

  if (insertError?.code === "23505") {
    redirect("/credit");
  }
  if (insertError) {
    console.error("Credit repayment failed", insertError);
    return { error: "Could not save this return payment. Please try again." };
  }

  // Record as Expense from the selected account in finance_transactions
  const categoryId = await ensureFinanceCategory(
    supabase,
    user.id,
    "expense",
    "Credit Repayment"
  );
  if (categoryId) {
    await supabase.from("finance_transactions").insert({
      user_id: user.id,
      category_id: categoryId,
      transaction_type: "expense",
      description: `Credit return to ${credit.person_name}`.slice(0, 200),
      amount,
      transaction_date: paymentDate,
      payment_mode: paymentMode,
      notes: notes || null,
      client_mutation_id: mutationValue,
    });
  }

  revalidatePath("/credit");
  revalidatePath("/upcoming");
  revalidatePath("/transactions");
  revalidatePath("/reports");
  redirect("/credit");
}
