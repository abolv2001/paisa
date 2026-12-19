"use client";

import { useActionState } from "react";
import { saveProfileSetupAction } from "@/app/actions/profile";

type ProfileSetupState = {
  error?: string;
};

const initialState: ProfileSetupState = {};

export function ProfileSetupForm({
  initialFullName,
  initialPhone,
}: {
  initialFullName: string;
  initialPhone: string;
}) {
  const [state, formAction, isPending] = useActionState(
    saveProfileSetupAction,
    initialState
  );

  return (
    <form action={formAction} className="mt-7 space-y-5">
      <div className="space-y-2">
        <label htmlFor="full-name" className="text-sm font-medium">
          Full name
        </label>
        <input
          id="full-name"
          name="fullName"
          type="text"
          autoComplete="name"
          required
          minLength={1}
          maxLength={120}
          defaultValue={initialFullName}
          className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground outline-none transition placeholder:text-muted focus-visible:border-primary"
          placeholder="Your name"
        />
      </div>

      <div className="space-y-2">
        <label htmlFor="phone" className="text-sm font-medium">
          Contact number <span className="text-muted">(optional)</span>
        </label>
        <input
          id="phone"
          name="phone"
          type="tel"
          autoComplete="tel"
          maxLength={32}
          defaultValue={initialPhone}
          className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground outline-none transition placeholder:text-muted focus-visible:border-primary"
          placeholder="Your phone number"
        />
      </div>

      {state.error && (
        <p
          role="alert"
          className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300"
        >
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={isPending}
        className="w-full rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:cursor-wait disabled:opacity-60"
      >
        {isPending ? "Saving profile…" : "Save and continue"}
      </button>
    </form>
  );
}
