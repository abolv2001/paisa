import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { resolveReportPeriod } from "@/lib/finance/report-period";
import { getAnalyticsReport } from "@/lib/finance/reports";
import {
  DEFAULT_USER_PREFERENCES,
  mergeUserPreferences,
  type CategoryItem,
  type SettingsPageData,
  type TrashedRecordItem,
} from "@/lib/finance/settings-types";

export async function getSettingsPageData(): Promise<SettingsPageData> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    throw authError;
  }
  if (!user) {
    redirect("/login?next=%2Fsettings");
  }

  // Try extended profile columns first; fall back gracefully if migration is pending
  let profileRow: {
    full_name: string | null;
    phone: string | null;
    theme: string | null;
    avatar_url?: string | null;
    preferences?: unknown;
  } | null = null;

  const { data: extProfile, error: extProfileError } = await supabase
    .from("profiles")
    .select("full_name, phone, theme, avatar_url, preferences")
    .eq("id", user.id)
    .maybeSingle();

  if (extProfileError) {
    const { data: baseProfile, error: baseError } = await supabase
      .from("profiles")
      .select("full_name, phone, theme")
      .eq("id", user.id)
      .maybeSingle();

    if (baseError) {
      throw baseError;
    }
    profileRow = baseProfile;
  } else {
    profileRow = extProfile;
  }

  // Categories + usage counts
  let rawCategories: Array<{
    id: string;
    name: string;
    category_type: "income" | "expense";
    is_disabled?: boolean;
  }> = [];

  const { data: extCats, error: extCatsError } = await supabase
    .from("finance_categories")
    .select("id, name, category_type, is_disabled")
    .eq("user_id", user.id)
    .is("deleted_at", null)
    .order("name", { ascending: true });

  if (extCatsError) {
    const { data: baseCats, error: baseCatsError } = await supabase
      .from("finance_categories")
      .select("id, name, category_type")
      .eq("user_id", user.id)
      .is("deleted_at", null)
      .order("name", { ascending: true });
    if (baseCatsError) {
      throw baseCatsError;
    }
    rawCategories = baseCats ?? [];
  } else {
    rawCategories = extCats ?? [];
  }

  const { data: txCategories, error: txCatError } = await supabase
    .from("finance_transactions")
    .select("category_id")
    .eq("user_id", user.id)
    .is("deleted_at", null);

  if (txCatError) {
    throw txCatError;
  }

  const usageMap = new Map<string, number>();
  for (const row of txCategories ?? []) {
    usageMap.set(row.category_id, (usageMap.get(row.category_id) ?? 0) + 1);
  }

  const categories: CategoryItem[] = rawCategories.map((c) => ({
    id: c.id,
    name: c.name,
    categoryType: c.category_type,
    isDisabled: Boolean(c.is_disabled),
    usageCount: usageMap.get(c.id) ?? 0,
  }));

  // Trashed records across modules
  const [
    trashedTx,
    trashedLoans,
    trashedSavings,
    trashedChitties,
    trashedLending,
    trashedPolicies,
    analytics,
  ] = await Promise.all([
    supabase
      .from("finance_transactions")
      .select("id, description, amount, transaction_date, deleted_at")
      .eq("user_id", user.id)
      .not("deleted_at", "is", null)
      .order("deleted_at", { ascending: false })
      .limit(30),
    supabase
      .from("loans")
      .select("id, lender_name, principal_amount, deleted_at")
      .eq("user_id", user.id)
      .not("deleted_at", "is", null)
      .order("deleted_at", { ascending: false })
      .limit(30),
    supabase
      .from("savings_accounts")
      .select("id, account_name, bank_name, deleted_at")
      .eq("user_id", user.id)
      .not("deleted_at", "is", null)
      .order("deleted_at", { ascending: false })
      .limit(30),
    supabase
      .from("chitties")
      .select("id, name, total_amount, deleted_at")
      .eq("user_id", user.id)
      .not("deleted_at", "is", null)
      .order("deleted_at", { ascending: false })
      .limit(30),
    supabase
      .from("lending_records")
      .select("id, amount_lent, lent_date, deleted_at")
      .eq("user_id", user.id)
      .not("deleted_at", "is", null)
      .order("deleted_at", { ascending: false })
      .limit(30),
    supabase
      .from("insurance_policies")
      .select("id, policy_name, company_name, deleted_at")
      .eq("user_id", user.id)
      .not("deleted_at", "is", null)
      .order("deleted_at", { ascending: false })
      .limit(30),
    getAnalyticsReport(resolveReportPeriod({ period: "monthly" })),
  ]);

  const trashedRecords: TrashedRecordItem[] = [
    ...(trashedTx.data ?? []).map((r) => ({
      id: r.id,
      table: "finance_transactions" as const,
      moduleLabel: "Transaction",
      title: r.description,
      subtitle: `₹${r.amount} · ${r.transaction_date}`,
      deletedAt: r.deleted_at as string,
    })),
    ...(trashedLoans.data ?? []).map((r) => ({
      id: r.id,
      table: "loans" as const,
      moduleLabel: "Loan",
      title: r.lender_name,
      subtitle: `Principal ₹${r.principal_amount}`,
      deletedAt: r.deleted_at as string,
    })),
    ...(trashedSavings.data ?? []).map((r) => ({
      id: r.id,
      table: "savings_accounts" as const,
      moduleLabel: "Savings Account",
      title: r.account_name,
      subtitle: r.bank_name ?? "Savings",
      deletedAt: r.deleted_at as string,
    })),
    ...(trashedChitties.data ?? []).map((r) => ({
      id: r.id,
      table: "chitties" as const,
      moduleLabel: "Chitty",
      title: r.name,
      subtitle: `Total ₹${r.total_amount}`,
      deletedAt: r.deleted_at as string,
    })),
    ...(trashedLending.data ?? []).map((r) => ({
      id: r.id,
      table: "lending_records" as const,
      moduleLabel: "Money Lent",
      title: `Lent ₹${r.amount_lent}`,
      subtitle: r.lent_date,
      deletedAt: r.deleted_at as string,
    })),
    ...(trashedPolicies.data ?? []).map((r) => ({
      id: r.id,
      table: "insurance_policies" as const,
      moduleLabel: "Insurance",
      title: r.policy_name,
      subtitle: r.company_name,
      deletedAt: r.deleted_at as string,
    })),
  ].sort((a, b) => (a.deletedAt < b.deletedAt ? 1 : -1));

  const preferences = profileRow?.preferences
    ? mergeUserPreferences(
        profileRow.preferences as Partial<typeof DEFAULT_USER_PREFERENCES>
      )
    : DEFAULT_USER_PREFERENCES;

  const theme =
    profileRow?.theme === "light" || profileRow?.theme === "dark"
      ? profileRow.theme
      : "system";

  return {
    user: {
      id: user.id,
      email: user.email ?? "",
      createdAt: user.created_at,
      lastSignInAt: user.last_sign_in_at ?? null,
    },
    profile: {
      fullName: profileRow?.full_name ?? "",
      phone: profileRow?.phone ?? "",
      avatarUrl: profileRow?.avatar_url ?? null,
      theme,
    },
    preferences,
    categories,
    loanTypes: [
      "Personal",
      "Vehicle",
      "Home",
      "Gold",
      "Credit Card",
      "Friends & Family",
      "Bank",
      "Other",
    ],
    savingsTypes: ["Bank Account", "Cash Reserve", "Other"],
    trashedRecords,
    dashboardPreviewStats: {
      totalIncome: analytics.summary.totalIncome,
      totalExpenses: analytics.summary.totalExpenses,
      outstandingDebt: analytics.summary.outstandingDebt,
      monthlyEmi: analytics.loans.totalMonthlyEmi,
      totalSavings: analytics.savingsAndChitty.totalSavingsBalance,
      totalReceivables: analytics.summary.totalReceivables,
      netWorth: analytics.summary.netWorth,
    },
    syncInfo: {
      status: "synced",
      checkedAt: new Date().toISOString(),
    },
  };
}
