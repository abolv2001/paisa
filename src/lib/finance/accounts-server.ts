import "server-only";
import { createClient } from "@/lib/supabase/server";
import {
  DEFAULT_PAYMENT_ACCOUNTS,
  type PaymentAccountOption,
} from "@/lib/finance/accounts";

export async function getUserPaymentAccounts(): Promise<PaymentAccountOption[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return DEFAULT_PAYMENT_ACCOUNTS;
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("preferences")
    .eq("id", user.id)
    .maybeSingle();

  if (error || !profile?.preferences) {
    return DEFAULT_PAYMENT_ACCOUNTS;
  }

  const prefs = profile.preferences as {
    paymentAccounts?: Array<{ id?: string; label?: string }>;
  };

  if (!Array.isArray(prefs.paymentAccounts) || prefs.paymentAccounts.length === 0) {
    return DEFAULT_PAYMENT_ACCOUNTS;
  }

  const valid = prefs.paymentAccounts
    .filter(
      (a): a is PaymentAccountOption =>
        typeof a?.id === "string" &&
        a.id.trim().length > 0 &&
        typeof a?.label === "string" &&
        a.label.trim().length > 0
    )
    .map((a) => ({
      id: a.id.trim().toLowerCase(),
      label: a.label.trim(),
    }));

  return valid.length > 0 ? valid : DEFAULT_PAYMENT_ACCOUNTS;
}
