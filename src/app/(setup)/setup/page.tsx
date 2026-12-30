import { Suspense } from "react";
import { io } from "next/cache";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ProfileSetupForm } from "./profile-setup-form";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Set up your profile | Paiસ",
};

export default function SetupPage() {
  return (
    <Suspense fallback={<SetupFallback />}>
      <ProfileSetupContent />
    </Suspense>
  );
}

async function ProfileSetupContent() {
  await io();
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
    .select("full_name, phone, onboarding_completed_at")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    throw profileError;
  }
  if (!profile) {
    return (
      <section
        role="alert"
        className="w-full max-w-xl rounded-3xl border border-border bg-surface p-6 text-sm leading-6 text-muted sm:p-8"
      >
        Your profile record is not available yet. Confirm that the Paiસ database
        migration has been applied, then refresh this page.
      </section>
    );
  }
  if (profile.onboarding_completed_at) {
    redirect("/");
  }

  return (
    <section className="w-full max-w-2xl rounded-3xl border border-border bg-surface p-6 shadow-sm sm:p-8">
      <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">
        Getting started · Workspace Setup
      </p>
      <h1 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
        Make Paiസ yours
      </h1>
      <p className="mt-3 text-sm leading-6 text-muted">
        Set up your profile, bank &amp; cash accounts, and income/expense categories. You can always customize these later in Settings.
      </p>
      <ProfileSetupForm
        initialFullName={profile.full_name ?? ""}
        initialPhone={profile.phone ?? ""}
      />
    </section>
  );
}

function SetupFallback() {
  return (
    <section
      aria-busy="true"
      className="w-full max-w-xl rounded-3xl border border-border bg-surface p-6 text-sm text-muted sm:p-8"
    >
      Loading your profile…
    </section>
  );
}
