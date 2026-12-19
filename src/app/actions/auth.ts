"use server";

import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { REMEMBER_ME_COOKIE, REMEMBER_ME_MAX_AGE_SECONDS } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getSafeRedirectPath } from "@/lib/auth/redirect";
import type { AuthFormState } from "@/lib/auth/types";

function getEmailAndPassword(formData: FormData) {
  const email = getEmail(formData);
  const password = formData.get("password");

  if (!email || typeof password !== "string" || !password) {
    return null;
  }

  return { email, password };
}

function getEmail(formData: FormData) {
  const email = formData.get("email");
  if (typeof email !== "string" || !email.trim()) {
    return null;
  }

  return email.trim().toLowerCase();
}

function getEmailRedirectUrl(nextPath: string) {
  const configuredSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  const vercelUrl = process.env.VERCEL_URL;

  if (process.env.NODE_ENV === "production" && !configuredSiteUrl && !vercelUrl) {
    throw new Error("Set NEXT_PUBLIC_SITE_URL before enabling production auth emails.");
  }

  const siteUrl =
    configuredSiteUrl ||
    (vercelUrl ? `https://${vercelUrl}` : "http://localhost:3000");
  const url = new URL(siteUrl);

  if (url.protocol !== "https:" && url.hostname !== "localhost" && url.hostname !== "127.0.0.1") {
    throw new Error("The auth redirect URL must use HTTPS outside local development.");
  }

  const callbackUrl = new URL("/auth/callback", url.origin);
  callbackUrl.searchParams.set("next", nextPath);
  return callbackUrl.toString();
}

export async function signInAction(
  _previousState: AuthFormState,
  formData: FormData
): Promise<AuthFormState> {
  const credentials = getEmailAndPassword(formData);
  if (!credentials) {
    return { error: "Enter a valid email address and password." };
  }

  const rememberMe = formData.get("rememberMe") === "on";
  const supabase = await createClient({ rememberMe });
  const { error } = await supabase.auth.signInWithPassword(credentials);
  if (error) {
    return { error: "The email or password is incorrect." };
  }

  const cookieStore = await cookies();
  cookieStore.set(REMEMBER_ME_COOKIE, rememberMe ? "1" : "0", {
    httpOnly: true,
    maxAge: rememberMe ? REMEMBER_ME_MAX_AGE_SECONDS : undefined,
    path: "/",
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });

  redirect(getSafeRedirectPath(formData.get("next")));
}

export async function signUpAction(
  _previousState: AuthFormState,
  formData: FormData
): Promise<AuthFormState> {
  const credentials = getEmailAndPassword(formData);
  const confirmPassword = formData.get("confirmPassword");

  if (!credentials) {
    return { error: "Enter a valid email address and password." };
  }
  if (credentials.password.length < 8) {
    return { error: "Choose a password with at least 8 characters." };
  }
  if (typeof confirmPassword !== "string" || credentials.password !== confirmPassword) {
    return { error: "The passwords do not match." };
  }

  const nextPath = getSafeRedirectPath(formData.get("next"));
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    ...credentials,
    options: { emailRedirectTo: getEmailRedirectUrl(nextPath) },
  });

  if (error) {
    return { error: "We couldn't create your account. Check your details and try again." };
  }

  if (data.session) {
    redirect(nextPath);
  }

  return {
    message: "Check your inbox for a confirmation link. You can sign in after confirming your email.",
  };
}

export async function requestPasswordResetAction(
  _previousState: AuthFormState,
  formData: FormData
): Promise<AuthFormState> {
  const email = getEmail(formData);
  if (!email) {
    return { error: "Enter a valid email address." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: getEmailRedirectUrl("/update-password"),
  });

  if (error) {
    return { error: "We couldn't send a reset link. Please try again later." };
  }

  return {
    message: "If an account exists for that address, you'll receive a password reset link.",
  };
}

export async function updatePasswordAction(
  _previousState: AuthFormState,
  formData: FormData
): Promise<AuthFormState> {
  const password = formData.get("password");
  const confirmPassword = formData.get("confirmPassword");

  if (typeof password !== "string" || password.length < 8) {
    return { error: "Choose a password with at least 8 characters." };
  }
  if (typeof confirmPassword !== "string" || password !== confirmPassword) {
    return { error: "The passwords do not match." };
  }

  const supabase = await createClient();
  const { data, error: claimsError } = await supabase.auth.getClaims();
  if (claimsError || !data?.claims) {
    return { error: "This password reset link is invalid or expired. Request a new one." };
  }

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    return { error: "We couldn't update your password. Please try again." };
  }

  redirect("/");
}

export async function signOutAction() {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut();
  if (error) {
    throw error;
  }

  const cookieStore = await cookies();
  cookieStore.set(REMEMBER_ME_COOKIE, "", {
    httpOnly: true,
    maxAge: 0,
    path: "/",
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });

  redirect("/login");
}
