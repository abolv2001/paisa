"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { TRANSACTION_PAYMENT_MODES } from "@/lib/finance/categories";
import { calculateLoanPaymentSplit } from "@/lib/finance/loan-calculations";
import { moneyToPaise, normalizeMoney } from "@/lib/finance/money";
import { createClient } from "@/lib/supabase/server";

export type UpcomingActionResult = {
  ok: boolean;
  message: string;
};

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error) {
    throw error;
  }
  if (!user) {
    redirect("/login?next=%2Fupcoming");
  }
  return { supabase, user };
}

export async function addUpcomingPaymentAction(input: {
  targetMonth: string;
  purpose: string;
  category: string;
  amount: string;
  dueDate: string;
  notes: string;
}): Promise<UpcomingActionResult> {
  if (!/^\d{4}-\d{2}$/.test(input.targetMonth)) {
    return { ok: false, message: "Choose a valid target month." };
  }
  const purpose = input.purpose.trim();
  const category = input.category.trim();
  const normalizedAmount = normalizeMoney(input.amount.trim());
  const notes = input.notes.trim();

  if (purpose.length < 1 || purpose.length > 200) {
    return { ok: false, message: "Purpose must be between 1 and 200 characters." };
  }
  if (category.length < 1 || category.length > 80) {
    return { ok: false, message: "Category must be between 1 and 80 characters." };
  }
  if (!normalizedAmount) {
    return { ok: false, message: "Enter a valid planned amount greater than zero." };
  }

  const { supabase, user } = await requireUser();
  const { error } = await supabase.from("upcoming_payments").insert({
    user_id: user.id,
    target_month: input.targetMonth,
    purpose,
    category,
    planned_amount: normalizedAmount,
    paid_amount: "0.00",
    due_date: input.dueDate || null,
    status: "pending",
    notes: notes || null,
  });

  if (error) {
    return {
      ok: false,
      message:
        "Could not save upcoming payment. Ensure the upcoming_payments SQL migration is applied.",
    };
  }

  revalidatePath("/upcoming");
  revalidatePath("/reports");
  return { ok: true, message: `Added "${purpose}" to ${input.targetMonth}.` };
}

export async function markUpcomingPaymentAction(input: {
  id: string;
  mode: "full" | "custom";
  customAmount?: string;
  paymentMode?: string;
}): Promise<UpcomingActionResult> {
  const { supabase, user } = await requireUser();
  const { data: row, error: fetchError } = await supabase
    .from("upcoming_payments")
    .select("id, purpose, category, planned_amount, paid_amount")
    .eq("id", input.id)
    .eq("user_id", user.id)
    .is("deleted_at", null)
    .maybeSingle();

  if (fetchError || !row) {
    return { ok: false, message: "Upcoming payment record not found." };
  }

  const rawPaymentMode = (input.paymentMode ?? "sib").toLowerCase().trim();
  const paymentMode = Object.hasOwn(TRANSACTION_PAYMENT_MODES, rawPaymentMode)
    ? rawPaymentMode
    : "sib";

  const plannedPaise = moneyToPaise(String(row.planned_amount)) ?? BigInt("0");
  const currentPaidPaise = moneyToPaise(String(row.paid_amount)) ?? BigInt("0");

  let deltaPaise = BigInt("0");
  let nextPaidPaise = plannedPaise;

  if (input.mode === "custom") {
    const normalized = normalizeMoney((input.customAmount ?? "").trim());
    if (!normalized) {
      return { ok: false, message: "Enter a valid payment amount greater than zero." };
    }
    deltaPaise = moneyToPaise(normalized) ?? BigInt("0");
    nextPaidPaise = currentPaidPaise + deltaPaise;
  } else {
    deltaPaise = plannedPaise > currentPaidPaise ? plannedPaise - currentPaidPaise : plannedPaise;
    nextPaidPaise = plannedPaise;
  }

  if (deltaPaise <= BigInt("0")) {
    return { ok: false, message: "Payment amount must be greater than zero." };
  }

  const formatPaise = (v: bigint) =>
    `${v / BigInt("100")}.${(v % BigInt("100")).toString().padStart(2, "0")}`;

  const deltaAmountStr = formatPaise(deltaPaise);
  const today = new Date().toISOString().slice(0, 10);
  const mutationId = randomUUID();
  const purposeLower = row.purpose.toLowerCase();

  let syncedModule = "Transactions";

  // 1. Sync to Loans / Chitties / Insurance if applicable (DB triggers also add to finance_transactions)
  if (row.category === "Loan EMI") {
    const { data: loans } = await supabase
      .from("loans")
      .select("id, lender_name, principal_amount, annual_interest_rate, interest_method, status")
      .eq("user_id", user.id)
      .eq("status", "active")
      .is("deleted_at", null);

    const matchedLoan = (loans ?? []).find((l) =>
      purposeLower.includes(l.lender_name.toLowerCase().trim())
    );

    if (matchedLoan) {
      const { data: balanceRow } = await supabase
        .from("loan_balances")
        .select("outstanding_balance")
        .eq("id", matchedLoan.id)
        .maybeSingle();

      const outstandingStr = String(balanceRow?.outstanding_balance ?? matchedLoan.principal_amount);
      const split = calculateLoanPaymentSplit(
        deltaAmountStr,
        outstandingStr,
        String(matchedLoan.principal_amount),
        matchedLoan.annual_interest_rate !== null ? String(matchedLoan.annual_interest_rate) : null,
        matchedLoan.interest_method
      );

      const { error: loanPayError } = await supabase.from("loan_payments").insert({
        user_id: user.id,
        loan_id: matchedLoan.id,
        amount: deltaAmountStr,
        principal_paid: split ? split.principalPaid : deltaAmountStr,
        interest_paid: split ? split.interestPaid : "0.00",
        payment_date: today,
        payment_mode: paymentMode,
        payment_status: "paid",
        client_mutation_id: mutationId,
      });

      if (!loanPayError) {
        syncedModule = `Loans (${matchedLoan.lender_name}) & Transactions`;
      }
    }
  } else if (row.category === "Chitty") {
    const { data: chitties } = await supabase
      .from("chitties")
      .select("id, name, status")
      .eq("user_id", user.id)
      .eq("status", "active")
      .is("deleted_at", null);

    const matchedChitty = (chitties ?? []).find((c) =>
      purposeLower.includes(c.name.toLowerCase().trim())
    );

    if (matchedChitty) {
      const { error: chittyPayError } = await supabase.from("chitty_payments").insert({
        user_id: user.id,
        chitty_id: matchedChitty.id,
        amount: deltaAmountStr,
        payment_date: today,
        payment_mode: paymentMode,
        payment_status: "paid",
        client_mutation_id: mutationId,
      });

      if (!chittyPayError) {
        syncedModule = `Chitty (${matchedChitty.name}) & Transactions`;
      }
    }
  } else if (row.category === "Insurance") {
    const { data: policies } = await supabase
      .from("insurance_policies")
      .select("id, policy_name, status")
      .eq("user_id", user.id)
      .eq("status", "active")
      .is("deleted_at", null);

    const matchedPolicy = (policies ?? []).find((p) =>
      purposeLower.includes(p.policy_name.toLowerCase().trim())
    );

    if (matchedPolicy) {
      const { error: insPayError } = await supabase.from("insurance_payments").insert({
        user_id: user.id,
        policy_id: matchedPolicy.id,
        amount: deltaAmountStr,
        payment_date: today,
        payment_mode: paymentMode,
        client_mutation_id: mutationId,
      });

      if (!insPayError) {
        syncedModule = `Insurance (${matchedPolicy.policy_name}) & Transactions`;
      }
    }
  } else if (row.category === "Debt Return") {
    const { data: credits } = await supabase
      .from("money_credits")
      .select("id, person_name")
      .eq("user_id", user.id)
      .is("deleted_at", null);

    const matchedCredit = (credits ?? []).find((c) =>
      purposeLower.includes(c.person_name.toLowerCase().trim())
    );

    if (matchedCredit) {
      await supabase.from("money_credit_repayments").insert({
        user_id: user.id,
        credit_id: matchedCredit.id,
        amount_paid: deltaAmountStr,
        payment_date: today,
        payment_mode: paymentMode,
        notes: "Paid via Upcoming Payments",
        client_mutation_id: mutationId,
      });
      syncedModule = `Money Credit (${matchedCredit.person_name}) & Transactions`;
    }
  }

  // 2. For general categories (or Debt Return / unmatched domain entries), record in finance_transactions
  if (
    syncedModule === "Transactions" ||
    syncedModule.startsWith("Money Credit")
  ) {
    const { data: existingCategories } = await supabase
      .from("finance_categories")
      .select("id, name")
      .eq("user_id", user.id)
      .eq("category_type", "expense")
      .is("deleted_at", null);

    let categoryId = (existingCategories ?? []).find(
      (c) => c.name.toLowerCase() === row.category.toLowerCase().trim()
    )?.id;

    if (!categoryId) {
      const { data: createdCat } = await supabase
        .from("finance_categories")
        .insert({
          user_id: user.id,
          category_type: "expense",
          name: row.category,
        })
        .select("id")
        .maybeSingle();
      categoryId = createdCat?.id;
    }

    if (categoryId) {
      await supabase.from("finance_transactions").insert({
        user_id: user.id,
        category_id: categoryId,
        transaction_type: "expense",
        description: row.purpose,
        amount: deltaAmountStr,
        transaction_date: today,
        payment_mode: paymentMode,
        notes: "Recorded from Upcoming Payments",
        client_mutation_id: mutationId,
      });
    }
  }

  const nextStatus: "pending" | "partial" | "paid" =
    nextPaidPaise >= plannedPaise
      ? "paid"
      : nextPaidPaise > BigInt("0")
        ? "partial"
        : "pending";

  const { error: updateError } = await supabase
    .from("upcoming_payments")
    .update({
      paid_amount: formatPaise(nextPaidPaise),
      status: nextStatus,
    })
    .eq("id", input.id)
    .eq("user_id", user.id);

  if (updateError) {
    return { ok: false, message: "Could not update payment status." };
  }

  revalidatePath("/upcoming");
  revalidatePath("/transactions");
  revalidatePath("/loans");
  revalidatePath("/chitties");
  revalidatePath("/insurance");
  revalidatePath("/reports");
  return {
    ok: true,
    message:
      nextStatus === "paid"
        ? `Marked paid (₹${deltaAmountStr} via ${paymentMode.toUpperCase()}) & synced to ${syncedModule}.`
        : `Recorded ₹${deltaAmountStr} via ${paymentMode.toUpperCase()} & synced to ${syncedModule}.`,
  };
}

export async function resetUpcomingPaymentAction(
  id: string
): Promise<UpcomingActionResult> {
  const { supabase, user } = await requireUser();
  const { error } = await supabase
    .from("upcoming_payments")
    .update({ paid_amount: "0.00", status: "pending" })
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    return { ok: false, message: "Could not reset payment status." };
  }

  revalidatePath("/upcoming");
  revalidatePath("/reports");
  return { ok: true, message: "Payment reset to pending." };
}

export async function deleteUpcomingPaymentAction(
  id: string
): Promise<UpcomingActionResult> {
  const { supabase, user } = await requireUser();
  const { error } = await supabase
    .from("upcoming_payments")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    return { ok: false, message: "Could not remove upcoming payment." };
  }

  revalidatePath("/upcoming");
  revalidatePath("/reports");
  return { ok: true, message: "Removed from upcoming payments." };
}

export async function importMonthlyCommitmentsAction(
  targetMonth: string
): Promise<UpcomingActionResult> {
  if (!/^\d{4}-\d{2}$/.test(targetMonth)) {
    return { ok: false, message: "Invalid target month." };
  }

  const { supabase, user } = await requireUser();
  const [loansRes, chittiesRes, insuranceRes, creditsRes, existingRes] =
    await Promise.all([
      supabase
        .from("loans")
        .select("lender_name, emi_amount, emi_due_day, status")
        .eq("user_id", user.id)
        .eq("status", "active")
        .is("deleted_at", null),
      supabase
        .from("chitties")
        .select("name, monthly_installment, due_day, status")
        .eq("user_id", user.id)
        .eq("status", "active")
        .is("deleted_at", null),
      supabase
        .from("insurance_policies")
        .select("policy_name, premium_amount, renewal_date, status")
        .eq("user_id", user.id)
        .eq("status", "active")
        .is("deleted_at", null),
      supabase
        .from("money_credits")
        .select("id, person_name, amount, due_date")
        .eq("user_id", user.id)
        .is("deleted_at", null),
      supabase
        .from("upcoming_payments")
        .select("purpose")
        .eq("user_id", user.id)
        .eq("target_month", targetMonth)
        .is("deleted_at", null),
    ]);

  const existingPurposes = new Set(
    (existingRes.data ?? []).map((r) => r.purpose.toLowerCase().trim())
  );

  const [yearStr, monthStr] = targetMonth.split("-");
  const maxDay = new Date(
    Date.UTC(Number(yearStr), Number(monthStr), 0)
  ).getUTCDate();
  const makeDate = (day: number | null) =>
    day
      ? `${targetMonth}-${String(Math.min(day, maxDay)).padStart(2, "0")}`
      : null;

  const toInsert: Array<{
    user_id: string;
    target_month: string;
    purpose: string;
    category: string;
    planned_amount: string | number;
    paid_amount: string;
    due_date: string | null;
    status: "pending";
  }> = [];

  for (const loan of loansRes.data ?? []) {
    const emi = Number(loan.emi_amount);
    if (emi <= 0) continue;
    const purpose = `${loan.lender_name} EMI`;
    if (existingPurposes.has(purpose.toLowerCase())) continue;
    toInsert.push({
      user_id: user.id,
      target_month: targetMonth,
      purpose,
      category: "Loan EMI",
      planned_amount: loan.emi_amount,
      paid_amount: "0.00",
      due_date: makeDate(loan.emi_due_day),
      status: "pending",
    });
  }

  for (const chitty of chittiesRes.data ?? []) {
    const purpose = `${chitty.name} Chitty`;
    if (existingPurposes.has(purpose.toLowerCase())) continue;
    toInsert.push({
      user_id: user.id,
      target_month: targetMonth,
      purpose,
      category: "Chitty",
      planned_amount: chitty.monthly_installment,
      paid_amount: "0.00",
      due_date: makeDate(chitty.due_day),
      status: "pending",
    });
  }

  for (const pol of insuranceRes.data ?? []) {
    if (pol.renewal_date && pol.renewal_date.startsWith(targetMonth)) {
      const purpose = `${pol.policy_name} Premium`;
      if (existingPurposes.has(purpose.toLowerCase())) continue;
      toInsert.push({
        user_id: user.id,
        target_month: targetMonth,
        purpose,
        category: "Insurance",
        planned_amount: pol.premium_amount,
        paid_amount: "0.00",
        due_date: pol.renewal_date,
        status: "pending",
      });
    }
  }

  for (const cred of creditsRes.data ?? []) {
    if (cred.due_date && !cred.due_date.startsWith(targetMonth)) {
      continue;
    }
    const purpose = `Credit return - ${cred.person_name}`;
    if (existingPurposes.has(purpose.toLowerCase())) continue;
    toInsert.push({
      user_id: user.id,
      target_month: targetMonth,
      purpose,
      category: "Debt Return",
      planned_amount: cred.amount,
      paid_amount: "0.00",
      due_date: cred.due_date,
      status: "pending",
    });
  }

  if (toInsert.length === 0) {
    return {
      ok: true,
      message: "All active EMIs, chitties, and due renewals are already in this month's list.",
    };
  }

  const { error } = await supabase.from("upcoming_payments").insert(toInsert);
  if (error) {
    return { ok: false, message: "Could not import commitments." };
  }

  revalidatePath("/upcoming");
  revalidatePath("/reports");
  return {
    ok: true,
    message: `Imported ${toInsert.length} active commitment(s) for ${targetMonth}.`,
  };
}
