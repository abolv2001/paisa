import type { Metadata } from "next";
import { AuthForm } from "../auth-form";
import { requestPasswordResetAction } from "@/app/actions/auth";

export const metadata: Metadata = {
  title: "Reset password | Paiસ",
};

export default function ForgotPasswordPage() {
  return (
    <section className="w-full max-w-md rounded-3xl border border-border bg-surface p-6 shadow-sm sm:p-8">
      <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">Account recovery</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">Reset your password</h1>
      <p className="mt-2 text-sm leading-6 text-muted">
        Enter your account email and we’ll send a secure reset link if an account is registered.
      </p>
      <AuthForm action={requestPasswordResetAction} mode="forgot-password" />
    </section>
  );
}
