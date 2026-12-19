import type { Metadata } from "next";
import { AuthForm } from "../auth-form";
import { updatePasswordAction } from "@/app/actions/auth";

export const metadata: Metadata = {
  title: "Choose a new password | Paiસ",
};

export default function UpdatePasswordPage() {
  return (
    <section className="w-full max-w-md rounded-3xl border border-border bg-surface p-6 shadow-sm sm:p-8">
      <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">Account recovery</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">Choose a new password</h1>
      <p className="mt-2 text-sm leading-6 text-muted">Use at least 8 characters for your new password.</p>
      <AuthForm action={updatePasswordAction} mode="update-password" />
    </section>
  );
}
