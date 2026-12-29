import { Suspense, type ReactNode } from "react";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { createClient } from "@/lib/supabase/server";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<AppShellFallback />}>
      <ProfileGate>{children}</ProfileGate>
    </Suspense>
  );
}

async function ProfileGate({ children }: { children: ReactNode }) {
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
    redirect("/login");
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("onboarding_completed_at")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    throw profileError;
  }
  if (!profile?.onboarding_completed_at) {
    redirect("/setup");
  }

  return <AppShell>{children}</AppShell>;
}

function AppShellFallback() {
  return (
    <main
      aria-busy="true"
      className="min-h-screen bg-background px-4 py-8 text-sm text-muted"
    >
      Loading your workspace…
    </main>
  );
}
