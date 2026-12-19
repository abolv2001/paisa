import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthForm } from "../auth-form";
import { signUpAction } from "@/app/actions/auth";

export const metadata: Metadata = {
  title: "Create an account | Paiસ",
};

type SignupPageProps = {
  searchParams: Promise<{ next?: string | string[] }>;
};

export default function SignupPage({ searchParams }: SignupPageProps) {
  return (
    <Suspense
      fallback={
        <div role="status" className="w-full max-w-md rounded-3xl border border-border bg-surface p-8 text-sm text-muted">
          Loading sign-up…
        </div>
      }
    >
      <SignupPageContent searchParams={searchParams} />
    </Suspense>
  );
}

async function SignupPageContent({ searchParams }: SignupPageProps) {
  const params = await searchParams;
  const nextPath = Array.isArray(params.next) ? params.next[0] : params.next;

  return (
    <section className="w-full max-w-md rounded-3xl border border-border bg-surface p-6 shadow-sm sm:p-8">
      <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">A thoughtful start</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">Create your account</h1>
      <p className="mt-2 text-sm leading-6 text-muted">Sign up to make Paiસ your own.</p>
      <AuthForm action={signUpAction} mode="signup" nextPath={nextPath ?? "/"} />
    </section>
  );
}
