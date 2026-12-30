import { Suspense } from "react";
import { randomUUID } from "node:crypto";
import { io } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { EntryPageShell } from "@/components/quick-actions/entry-page-shell";
import { getUserPaymentAccounts } from "@/lib/finance/accounts-server";
import { InsurancePaymentForm } from "@/components/quick-actions/insurance-payment-form";

type InsurancePaymentPageProps = {
  searchParams: Promise<{ saved?: string }>;
};

export default function InsurancePaymentPage({
  searchParams,
}: InsurancePaymentPageProps) {
  return (
    <Suspense fallback={<EntryFallback />}>
      <InsurancePaymentContent searchParams={searchParams} />
    </Suspense>
  );
}

async function InsurancePaymentContent({
  searchParams,
}: InsurancePaymentPageProps) {
  const params = await searchParams;
  await io();
  const supabase = await createClient();
  const [accounts, { data: policies, error }] = await Promise.all([
    getUserPaymentAccounts(),
    supabase
      .from("insurance_policies")
      .select("id, policy_name, company_name, premium_amount")
      .is("deleted_at", null)
      .order("policy_name", { ascending: true }),
  ]);

  if (error) {
    throw error;
  }

  return (
    <EntryPageShell
      eyebrow="Insurance"
      title="Add insurance payment"
      description="Choose a policy or create one while recording its premium."
      backHref="/insurance"
      backLabel="Back to insurance"
    >
      <InsurancePaymentForm
        policies={policies ?? []}
        today={new Date().toISOString().slice(0, 10)}
        accounts={accounts}
        clientMutationId={randomUUID()}
        saved={params.saved === "1"}
      />
    </EntryPageShell>
  );
}

function EntryFallback() {
  return <div aria-busy="true" className="rounded-3xl border border-border bg-surface p-8 text-sm text-muted">Loading insurance form…</div>;
}
