"use client";

import Link from "next/link";
import { useActionState } from "react";
import type { AuthFormAction, AuthFormState } from "@/lib/auth/types";

type AuthFormProps = {
  action: AuthFormAction;
  mode: "login" | "signup" | "forgot-password" | "update-password";
  nextPath?: string;
};

const initialState: AuthFormState = {};

export function AuthForm({ action, mode, nextPath }: AuthFormProps) {
  const [state, formAction, isPending] = useActionState(action, initialState);
  const isSignup = mode === "signup";
  const isForgotPassword = mode === "forgot-password";
  const isUpdatePassword = mode === "update-password";
  const needsEmail = !isUpdatePassword;
  const needsPassword = !isForgotPassword;
  const needsPasswordConfirmation = isSignup || isUpdatePassword;
  const footerHref = isSignup
    ? `/login?next=${encodeURIComponent(nextPath ?? "/")}`
    : mode === "login"
      ? `/signup?next=${encodeURIComponent(nextPath ?? "/")}`
      : isForgotPassword
        ? "/login"
        : null;
  const footerText =
    isSignup || isForgotPassword
      ? "Sign in"
      : mode === "login"
        ? "Create an account"
        : null;

  return (
    <form action={formAction} className="mt-7 space-y-5">
      {nextPath && <input type="hidden" name="next" value={nextPath} />}

      {needsEmail && (
        <div className="space-y-2">
          <label htmlFor="email" className="text-sm font-medium">
            Email address
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground outline-none transition placeholder:text-muted focus-visible:border-primary"
            placeholder="you@example.com"
          />
        </div>
      )}

      {needsPassword && (
        <div className="space-y-2">
          <label htmlFor="password" className="text-sm font-medium">
            {isUpdatePassword ? "New password" : "Password"}
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete={isSignup || isUpdatePassword ? "new-password" : "current-password"}
            required
            minLength={isSignup || isUpdatePassword ? 8 : undefined}
            className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground outline-none transition placeholder:text-muted focus-visible:border-primary"
            placeholder={isSignup || isUpdatePassword ? "At least 8 characters" : "Enter your password"}
          />
        </div>
      )}

      {needsPasswordConfirmation && (
        <div className="space-y-2">
          <label htmlFor="confirm-password" className="text-sm font-medium">
            Confirm {isUpdatePassword ? "new " : ""}password
          </label>
          <input
            id="confirm-password"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground outline-none transition placeholder:text-muted focus-visible:border-primary"
            placeholder="Re-enter your password"
          />
        </div>
      )}

      {mode === "login" && (
        <div className="-mt-2 flex items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-sm text-muted">
            <input
              type="checkbox"
              name="rememberMe"
              className="h-4 w-4 rounded border-border accent-primary"
            />
            Remember me
          </label>
          <Link href="/forgot-password" className="text-sm font-medium text-primary underline-offset-4 hover:underline">
            Forgot password?
          </Link>
        </div>
      )}

      {state.error && (
        <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          {state.error}
        </p>
      )}
      {state.message && (
        <p role="status" className="rounded-xl border border-primary/30 bg-primary-soft px-4 py-3 text-sm text-foreground">
          {state.message}
        </p>
      )}

      <button
        type="submit"
        disabled={isPending}
        className="w-full rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:cursor-wait disabled:opacity-60"
      >
        {isPending
          ? "Please wait…"
          : isSignup
            ? "Create account"
            : isForgotPassword
              ? "Send reset link"
              : isUpdatePassword
                ? "Update password"
                : "Sign in"}
      </button>

      {footerHref && footerText && (
        <p className="text-center text-sm text-muted">
          {isSignup ? "Already have an account?" : isForgotPassword ? "Remembered your password?" : "New to Paiસ?"}{" "}
          <Link href={footerHref} className="font-semibold text-primary underline-offset-4 hover:underline">
            {footerText}
          </Link>
        </p>
      )}
    </form>
  );
}
