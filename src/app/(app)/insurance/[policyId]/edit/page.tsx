import { Suspense } from "react";
import Link from "next/link";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { InsurancePolicyForm } from "@/components/insurance/insurance-policy-form";
import { createClient } from "@/lib/supabase/server";

type EditInsurancePolicyPageProps = {
  params: Promise<{ policyId: string }>;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export default function EditInsurancePolicyPage({
  params,
}: EditInsurancePolicyPageProps) {
  return (
    <Suspense fallback={<div aria-busy="true" className="rounded-3xl border border-border bg-surface p-8 text-sm text-muted">Loading policy…</div>}>
      <EditInsurancePolicyContent params={params} />
    </Suspense>
  );
}

async function EditInsurancePolicyContent({
  params,
}: EditInsurancePolicyPageProps) {
  const { policyId } = await params;
  if (!UUID.test(policyId)) {
    notFound();
  }

  await io();
  const supabase = await createClient();
  const { data: policy, error } = await supabase
    .from("insurance_policies")
    .select(
      "id, policy_type, policy_name, company_name, policy_number, coverage_amount, premium_amount, premium_frequency, start_date, maturity_date, maturity_amount, paid_before_tracking, renewal_date, nominee_details, status, notes"
    )
    .eq("id", policyId)
    .is("deleted_at", null)
    .maybeSingle();

  if (error) {
    throw error;
  }
  if (!policy) {
    notFound();
  }

  return (
    <div className="mx-auto w-full max-w-3xl">
      <Link href="/insurance" className="inline-flex items-center gap-2 text-sm font-medium text-primary underline-offset-4 hover:underline">
        <ArrowLeft aria-hidden="true" size={16} />
        Back to insurance
      </Link>
      <section className="mt-5 rounded-3xl border border-border bg-surface p-6 shadow-sm sm:p-8">
        <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">Policy details</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Edit insurance policy</h1>
        <InsurancePolicyForm policyId={policy.id} initialValues={policy} />
      </section>
    </div>
  );
}
