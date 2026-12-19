import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthForm } from "../auth-form";
import { signInAction } from "@/app/actions/auth";

export const metadata: Metadata = {
  title: "Sign in | Paiસ",
};

type LoginPageProps = {
  searchParams: Promise<{ error?: string; next?: string | string[] }>;
};

export default function LoginPage({ searchParams }: LoginPageProps) {
  return (
    <Suspense
      fallback={
        <div role="status" className="w-full max-w-md rounded-3xl border border-border bg-surface p-8 text-sm text-muted">
          Loading sign-in…
        </div>
      }
    >
      <LoginPageContent searchParams={searchParams} />
    </Suspense>
  );
}

async function LoginPageContent({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const nextPath = Array.isArray(params.next) ? params.next[0] : params.next;

  return (
    <section className="w-full max-w-md rounded-3xl border border-border bg-surface p-6 shadow-sm sm:p-8">
      <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">Your personal space</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">Welcome back</h1>
      <p className="mt-2 text-sm leading-6 text-muted">Sign in to continue to Paiસ.</p>

      {params.error === "confirmation" && (
        <p role="status" className="mt-5 rounded-xl border border-border bg-primary-soft px-4 py-3 text-sm text-foreground">
          That confirmation or reset link is invalid or expired. Request a new link and try again.
        </p>
      )}

      <AuthForm action={signInAction} mode="login" nextPath={nextPath ?? "/"} />
    </section>
  );
}
