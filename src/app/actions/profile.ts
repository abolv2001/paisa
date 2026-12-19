"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type ProfileSetupState = {
  error?: string;
};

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

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .update({
      full_name: fullName,
      phone: phone || null,
      onboarding_completed_at: new Date().toISOString(),
    })
    .eq("id", user.id)
    .select("id")
    .maybeSingle();

  if (profileError) {
    console.error("Profile setup update failed", profileError);
    return { error: "We couldn't save your profile. Please try again." };
  }
  if (!profile) {
    return {
      error: "Your profile record is missing. Refresh the page and try again.",
    };
  }

  redirect("/");
}
