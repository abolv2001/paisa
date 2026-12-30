"use server";

import { redirect } from "next/navigation";
import {
  DEFAULT_PAYMENT_ACCOUNTS,
  type PaymentAccountOption,
} from "@/lib/finance/accounts";
import {
  DEFAULT_USER_PREFERENCES,
  mergeUserPreferences,
} from "@/lib/finance/settings-types";
import { createClient } from "@/lib/supabase/server";

export type ProfileSetupState = {
  error?: string;
};

function parseJsonArray<T>(raw: FormDataEntryValue | null): T[] {
  if (typeof raw !== "string") return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export async function saveProfileSetupAction(
  _previousState: ProfileSetupState,
  formData: FormData
): Promise<ProfileSetupState> {
  const fullNameValue = formData.get("fullName");
  const phoneValue = formData.get("phone");

  if (typeof fullNameValue !== "string" || typeof phoneValue !== "string") {
    return { error: "Enter a valid name and contact number." };
  }

  const fullName = fullNameValue.trim();
  const phone = phoneValue.trim();

  if (fullName.length < 1 || fullName.length > 120) {
    return { error: "Your name must be between 1 and 120 characters." };
  }
  if (phone.length > 32) {
    return { error: "Your contact number must be 32 characters or fewer." };
  }

  const rawAccounts = parseJsonArray<PaymentAccountOption>(
    formData.get("paymentAccountsJson")
  ).filter(
    (a) =>
      typeof a?.id === "string" &&
      a.id.trim().length > 0 &&
      typeof a?.label === "string" &&
      a.label.trim().length > 0
  );
  const paymentAccounts =
    rawAccounts.length > 0 ? rawAccounts : DEFAULT_PAYMENT_ACCOUNTS;

  const incomeCategories = parseJsonArray<string>(
    formData.get("incomeCategoriesJson")
  )
    .map((c) => (typeof c === "string" ? c.trim() : ""))
    .filter((c) => c.length > 0 && c.length <= 80);

  const expenseCategories = parseJsonArray<string>(
    formData.get("expenseCategoriesJson")
  )
    .map((c) => (typeof c === "string" ? c.trim() : ""))
    .filter((c) => c.length > 0 && c.length <= 80);

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    throw authError;
  }
  if (!user) {
    redirect("/login?next=%2Fsetup");
  }

  const nextPreferences = mergeUserPreferences({
    ...DEFAULT_USER_PREFERENCES,
    paymentAccounts,
  });

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .update({
      full_name: fullName,
      phone: phone || null,
      preferences: nextPreferences,
      onboarding_completed_at: new Date().toISOString(),
    })
    .eq("id", user.id)
    .select("id")
    .maybeSingle();

  if (profileError) {
    // Fallback if preferences column isn't migrated yet
    const { data: baseProfile, error: baseError } = await supabase
      .from("profiles")
      .update({
        full_name: fullName,
        phone: phone || null,
        onboarding_completed_at: new Date().toISOString(),
      })
      .eq("id", user.id)
      .select("id")
      .maybeSingle();

    if (baseError || !baseProfile) {
      console.error("Profile setup update failed", baseError);
      return { error: "We couldn't save your profile. Please try again." };
    }
  } else if (!profile) {
    return {
      error: "Your profile record is missing. Refresh the page and try again.",
    };
  }

  // Seed user's chosen income & expense categories
  const categoryRows = [
    ...[...new Set(incomeCategories)].map((name) => ({
      user_id: user.id,
      category_type: "income" as const,
      name,
    })),
    ...[...new Set(expenseCategories)].map((name) => ({
      user_id: user.id,
      category_type: "expense" as const,
      name,
    })),
  ];

  if (categoryRows.length > 0) {
    const { data: existingCats } = await supabase
      .from("finance_categories")
      .select("category_type, name")
      .eq("user_id", user.id)
      .is("deleted_at", null);

    const existingKeys = new Set(
      (existingCats ?? []).map(
        (c) => `${c.category_type}:${c.name.toLowerCase()}`
      )
    );
    const missingRows = categoryRows.filter(
      (r) => !existingKeys.has(`${r.category_type}:${r.name.toLowerCase()}`)
    );

    if (missingRows.length > 0) {
      await supabase.from("finance_categories").insert(missingRows);
    }
  }

  redirect("/");
}
