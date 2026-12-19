import { Suspense } from "react";
import { randomUUID } from "node:crypto";
import { io } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { EntryPageShell } from "@/components/quick-actions/entry-page-shell";
import { ChittyPaymentForm } from "@/components/quick-actions/chitty-payment-form";

type ChittyPaymentPageProps = {
  searchParams: Promise<{ saved?: string }>;
};

export default function ChittyPaymentPage({
  searchParams,
}: ChittyPaymentPageProps) {
  return (
    <Suspense fallback={<EntryFallback />}>
      <ChittyPaymentContent searchParams={searchParams} />
    </Suspense>
  );
}

async function ChittyPaymentContent({ searchParams }: ChittyPaymentPageProps) {
  const params = await searchParams;
  await io();
  const supabase = await createClient();
  const { data: chitties, error } = await supabase
    .from("chitties")
    .select("id, name, monthly_installment, status")
    .is("deleted_at", null)
    .order("name", { ascending: true });

  if (error) {
    throw error;
  }

  return (
    <EntryPageShell
      eyebrow="Chitty"
      title="Add chitty payment"
      description="Choose a chitty or create one while recording this installment."
      backHref="/chitties"
      backLabel="Back to chitty"
    >
      <ChittyPaymentForm
        chitties={chitties ?? []}
        today={new Date().toISOString().slice(0, 10)}
        clientMutationId={randomUUID()}
        saved={params.saved === "1"}
      />
    </EntryPageShell>
  );
}

function EntryFallback() {
  return <div aria-busy="true" className="rounded-3xl border border-border bg-surface p-8 text-sm text-muted">Loading chitty form…</div>;
}
