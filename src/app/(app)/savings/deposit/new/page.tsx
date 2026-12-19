import { Suspense } from "react";
import { randomUUID } from "node:crypto";
import { io } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { EntryPageShell } from "@/components/quick-actions/entry-page-shell";
import { SavingsDepositForm } from "@/components/quick-actions/savings-deposit-form";

type SavingsDepositPageProps = {
  searchParams: Promise<{ saved?: string }>;
};

export default function SavingsDepositPage({
  searchParams,
}: SavingsDepositPageProps) {
  return (
    <Suspense fallback={<EntryFallback />}>
      <SavingsDepositContent searchParams={searchParams} />
    </Suspense>
  );
}

async function SavingsDepositContent({
  searchParams,
}: SavingsDepositPageProps) {
  const params = await searchParams;
  await io();
  const supabase = await createClient();
  const { data: accounts, error } = await supabase
    .from("savings_accounts")
    .select("id, account_name, bank_name")
    .eq("status", "active")
    .is("deleted_at", null)
    .order("account_name", { ascending: true });

  if (error) {
    throw error;
  }

  return (
    <EntryPageShell
      eyebrow="Savings"
      title="Add savings deposit"
      description="Choose an account or create one while recording this deposit."
    >
      <SavingsDepositForm
        accounts={accounts ?? []}
        today={new Date().toISOString().slice(0, 10)}
        clientMutationId={randomUUID()}
        saved={params.saved === "1"}
      />
    </EntryPageShell>
  );
}

function EntryFallback() {
  return <div aria-busy="true" className="rounded-3xl border border-border bg-surface p-8 text-sm text-muted">Loading deposit form…</div>;
}
