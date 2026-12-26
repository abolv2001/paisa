"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  mergeUserPreferences,
  type TrashedRecordItem,
  type UserPreferences,
} from "@/lib/finance/settings-types";

export type ActionResult = {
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
    redirect("/login?next=%2Fsettings");
  }
  return { supabase, user };
}

export async function updateProfileInfoAction(input: {
  fullName: string;
  phone: string;
  avatarUrl: string | null;
}): Promise<ActionResult> {
  const fullName = input.fullName.trim();
  const phone = input.phone.trim();

  if (fullName.length < 1 || fullName.length > 120) {
    return { ok: false, message: "Full name must be between 1 and 120 characters." };
  }
  if (phone.length > 32) {
    return { ok: false, message: "Phone number must be 32 characters or fewer." };
  }
  if (input.avatarUrl && input.avatarUrl.length > 350_000) {
    return { ok: false, message: "Profile photo is too large. Choose an image under 250 KB." };
  }

  const { supabase, user } = await requireUser();
  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: fullName,
      phone: phone || null,
      avatar_url: input.avatarUrl,
    })
    .eq("id", user.id);

  if (error) {
    // Fallback if avatar_url column hasn't been migrated yet
    const { error: baseError } = await supabase
      .from("profiles")
      .update({
        full_name: fullName,
        phone: phone || null,
      })
      .eq("id", user.id);

    if (baseError) {
      return { ok: false, message: "Could not save profile changes." };
    }
    return {
      ok: true,
      message: "Name & phone saved. Run the settings SQL migration to persist profile photos.",
    };
  }

  revalidatePath("/settings");
  return { ok: true, message: "Profile updated." };
}

export async function updateThemePreferenceAction(
  theme: "light" | "dark" | "system"
): Promise<ActionResult> {
  const { supabase, user } = await requireUser();
  const { error } = await supabase
    .from("profiles")
    .update({ theme })
    .eq("id", user.id);

  if (error) {
    return { ok: false, message: "Could not save theme preference." };
  }
  revalidatePath("/settings");
  return { ok: true, message: "Theme preference saved." };
}

export async function saveUserPreferencesAction(
  nextPrefs: UserPreferences
): Promise<ActionResult> {
  const sanitized = mergeUserPreferences(nextPrefs);
  const { supabase, user } = await requireUser();

  const { error } = await supabase
    .from("profiles")
    .update({ preferences: sanitized })
    .eq("id", user.id);

  if (error) {
    return {
      ok: false,
      message:
        "Could not save preferences to Supabase. Ensure the latest settings migration has been applied.",
    };
  }

  revalidatePath("/settings");
  return { ok: true, message: "Preferences saved to your account." };
}

export async function changePasswordAction(input: {
  newPassword: string;
  confirmPassword: string;
}): Promise<ActionResult> {
  if (input.newPassword.length < 8) {
    return { ok: false, message: "Password must be at least 8 characters." };
  }
  if (input.newPassword !== input.confirmPassword) {
    return { ok: false, message: "Passwords do not match." };
  }

  const { supabase } = await requireUser();
  const { error } = await supabase.auth.updateUser({
    password: input.newPassword,
  });

  if (error) {
    return { ok: false, message: error.message || "Could not update password." };
  }
  return { ok: true, message: "Password updated successfully." };
}

export async function signOutOtherSessionsAction(): Promise<ActionResult> {
  const { supabase } = await requireUser();
  const { error } = await supabase.auth.signOut({ scope: "others" });
  if (error) {
    return { ok: false, message: error.message || "Could not log out other devices." };
  }
  return { ok: true, message: "Signed out from all other devices." };
}

export async function deleteAccountDataAction(): Promise<ActionResult> {
  const { supabase, user } = await requireUser();
  const now = new Date().toISOString();

  await Promise.all([
    supabase.from("finance_transactions").update({ deleted_at: now }).eq("user_id", user.id),
    supabase.from("finance_categories").update({ deleted_at: now }).eq("user_id", user.id),
    supabase.from("savings_accounts").update({ deleted_at: now }).eq("user_id", user.id),
    supabase.from("loans").update({ deleted_at: now }).eq("user_id", user.id),
    supabase.from("chitties").update({ deleted_at: now }).eq("user_id", user.id),
    supabase.from("lending_records").update({ deleted_at: now }).eq("user_id", user.id),
    supabase.from("insurance_policies").update({ deleted_at: now }).eq("user_id", user.id),
  ]);

  await supabase.auth.signOut();
  redirect("/login");
}

export async function addCategoryAction(input: {
  name: string;
  categoryType: "income" | "expense";
}): Promise<ActionResult> {
  const name = input.name.trim();
  if (name.length < 1 || name.length > 80) {
    return { ok: false, message: "Category name must be between 1 and 80 characters." };
  }

  const { supabase, user } = await requireUser();
  const { error } = await supabase.from("finance_categories").insert({
    user_id: user.id,
    category_type: input.categoryType,
    name,
  });

  if (error?.code === "23505") {
    return { ok: false, message: "That category already exists." };
  }
  if (error) {
    return { ok: false, message: "Could not add category." };
  }

  revalidatePath("/settings");
  return { ok: true, message: `Added "${name}".` };
}

export async function renameCategoryAction(input: {
  categoryId: string;
  name: string;
}): Promise<ActionResult> {
  const name = input.name.trim();
  if (name.length < 1 || name.length > 80) {
    return { ok: false, message: "Category name must be between 1 and 80 characters." };
  }

  const { supabase, user } = await requireUser();
  const { error } = await supabase
    .from("finance_categories")
    .update({ name })
    .eq("id", input.categoryId)
    .eq("user_id", user.id)
    .is("deleted_at", null);

  if (error?.code === "23505") {
    return { ok: false, message: "A category with that name already exists." };
  }
  if (error) {
    return { ok: false, message: "Could not update category." };
  }

  revalidatePath("/settings");
  return { ok: true, message: "Category renamed." };
}

export async function toggleCategoryDisabledAction(input: {
  categoryId: string;
  isDisabled: boolean;
}): Promise<ActionResult> {
  const { supabase, user } = await requireUser();
  const { error } = await supabase
    .from("finance_categories")
    .update({ is_disabled: input.isDisabled })
    .eq("id", input.categoryId)
    .eq("user_id", user.id)
    .is("deleted_at", null);

  if (error) {
    return {
      ok: false,
      message: "Could not update category status. Ensure the settings migration is applied.",
    };
  }

  revalidatePath("/settings");
  return {
    ok: true,
    message: input.isDisabled ? "Category disabled." : "Category enabled.",
  };
}

export async function deleteUnusedCategoryAction(
  categoryId: string
): Promise<ActionResult> {
  const { supabase, user } = await requireUser();
  const { count, error: countError } = await supabase
    .from("finance_transactions")
    .select("id", { count: "exact", head: true })
    .eq("category_id", categoryId)
    .eq("user_id", user.id)
    .is("deleted_at", null);

  if (countError) {
    return { ok: false, message: "Could not verify category usage." };
  }
  if ((count ?? 0) > 0) {
    return {
      ok: false,
      message: "This category is used in existing transactions and cannot be deleted. You can disable it instead.",
    };
  }

  const { error } = await supabase
    .from("finance_categories")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", categoryId)
    .eq("user_id", user.id)
    .is("deleted_at", null);

  if (error) {
    return { ok: false, message: "Could not remove category." };
  }

  revalidatePath("/settings");
  return { ok: true, message: "Category removed." };
}

export async function restoreTrashedRecordAction(input: {
  table: TrashedRecordItem["table"];
  recordId: string;
}): Promise<ActionResult> {
  const { supabase, user } = await requireUser();
  const { error } = await supabase
    .from(input.table)
    .update({ deleted_at: null })
    .eq("id", input.recordId)
    .eq("user_id", user.id);

  if (error) {
    return { ok: false, message: "Could not restore record." };
  }

  revalidatePath("/settings");
  return { ok: true, message: "Record restored." };
}

export async function permanentlyDeleteTrashedRecordAction(input: {
  table: TrashedRecordItem["table"];
  recordId: string;
}): Promise<ActionResult> {
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("permanently_delete_trashed_record", {
    p_table_name: input.table,
    p_record_id: input.recordId,
  });

  if (error) {
    return {
      ok: false,
      message:
        "Could not permanently delete record. Ensure the settings SQL migration is applied.",
    };
  }

  revalidatePath("/settings");
  return { ok: true, message: "Record permanently deleted." };
}

export async function fetchAllExportDataAction(range?: {
  from?: string;
  to?: string;
}) {
  const { supabase, user } = await requireUser();

  let txQuery = supabase
    .from("finance_transactions")
    .select("transaction_date, transaction_type, description, amount, payment_mode, notes")
    .eq("user_id", user.id)
    .is("deleted_at", null)
    .order("transaction_date", { ascending: false });

  if (range?.from) {
    txQuery = txQuery.gte("transaction_date", range.from);
  }
  if (range?.to) {
    txQuery = txQuery.lte("transaction_date", range.to);
  }

  const [txRes, loansRes, savingsRes, chittiesRes, lendingRes, insuranceRes] =
    await Promise.all([
      txQuery,
      supabase
        .from("loans")
        .select("lender_name, loan_type, principal_amount, emi_amount, total_tenure_months, remaining_tenure_months, start_date, status")
        .eq("user_id", user.id)
        .is("deleted_at", null),
      supabase
        .from("savings_account_balances")
        .select("account_name, bank_name, account_type, current_balance, status")
        .eq("user_id", user.id),
      supabase
        .from("chitties")
        .select("name, total_amount, monthly_installment, total_tenure_months, start_date, end_date, status")
        .eq("user_id", user.id)
        .is("deleted_at", null),
      supabase
        .from("lending_records")
        .select("amount_lent, lent_date, expected_return_date, payment_mode, notes")
        .eq("user_id", user.id)
        .is("deleted_at", null),
      supabase
        .from("insurance_policies")
        .select("policy_name, company_name, policy_type, coverage_amount, premium_amount, premium_frequency, renewal_date, status")
        .eq("user_id", user.id)
        .is("deleted_at", null),
    ]);

  return {
    transactions: txRes.data ?? [],
    loans: loansRes.data ?? [],
    savings: savingsRes.data ?? [],
    chitties: chittiesRes.data ?? [],
    lending: lendingRes.data ?? [],
    insurance: insuranceRes.data ?? [],
  };
}
