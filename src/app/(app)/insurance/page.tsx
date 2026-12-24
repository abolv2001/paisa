import { Suspense } from "react";
import Link from "next/link";
import { io } from "next/cache";
import { Pencil, Plus, ShieldCheck } from "lucide-react";
import { formatRupees, formatTransactionDate } from "@/lib/finance/transactions";
import { sumMoneyAmounts } from "@/lib/finance/money";
import { getInsuranceLedger } from "@/lib/finance/managed-ledgers";

const frequencyLabels: Record<string, string> = {
  monthly: "Monthly",
  quarterly: "Quarterly",
  half_yearly: "Half-yearly",
  yearly: "Yearly",
};

const policyTypeLabels: Record<string, string> = {
  health: "Health",
  life: "Life",
  vehicle: "Vehicle",
  other: "Other",
};

export default function InsurancePage() {
  return (
    <Suspense fallback={<LedgerFallback />}>
      <InsuranceLedger />
    </Suspense>
  );
}

async function InsuranceLedger() {
  await io();
  const policies = await getInsuranceLedger();
  const totalPaid = sumMoneyAmounts(policies.map((policy) => policy.paid_amount));
  const activePolicies = policies.filter((policy) => policy.status === "active").length;

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">
            Policy records
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
            Insurance
          </h1>
          <p className="mt-2 text-sm text-muted">
            Review your policies, premiums, and recorded payments.
          </p>
        </div>
        <Link
          href="/insurance/payments/new"
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
        >
          <Plus aria-hidden="true" size={17} />
          Add insurance payment
        </Link>
      </header>

      {policies.length === 0 ? (
        <section className="rounded-3xl border border-dashed border-border bg-surface px-6 py-12 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-soft text-primary">
            <ShieldCheck aria-hidden="true" size={23} />
          </span>
          <h2 className="mt-4 font-semibold">No insurance policies</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">
            Add a policy while recording its first premium payment.
          </p>
          <Link
            href="/insurance/payments/new"
            className="mt-5 inline-flex min-h-10 items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground"
          >
            Add your first policy
          </Link>
        </section>
      ) : (
        <>
          <section aria-label="Insurance totals" className="grid gap-3 sm:grid-cols-3">
            <SummaryCard label="Policies" amount={String(policies.length)} />
            <SummaryCard label="Active policies" amount={String(activePolicies)} />
            <SummaryCard label="Premiums paid" amount={formatRupees(totalPaid)} />
          </section>

          <section aria-label="Insurance policy ledger" className="overflow-hidden rounded-3xl border border-border bg-surface">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1250px] text-left text-sm">
                <thead className="border-b border-border bg-background text-xs text-muted">
                  <tr>
                    <th scope="col" className="px-5 py-3 font-medium">Policy</th>
                    <th scope="col" className="px-4 py-3 font-medium">Type</th>
                    <th scope="col" className="px-4 py-3 font-medium">Coverage</th>
                    <th scope="col" className="px-4 py-3 font-medium">Premium</th>
                    <th scope="col" className="px-4 py-3 font-medium">Paid so far</th>
                    <th scope="col" className="px-4 py-3 font-medium">Remaining premiums</th>
                    <th scope="col" className="px-4 py-3 font-medium">Maturity date</th>
                    <th scope="col" className="px-4 py-3 font-medium">Maturity amount</th>
                    <th scope="col" className="px-4 py-3 font-medium">Renewal date</th>
                    <th scope="col" className="px-5 py-3 font-medium">Status</th>
                    <th scope="col" className="px-5 py-3 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {policies.map((policy) => (
                    <tr key={policy.id} className="align-middle">
                      <td className="px-5 py-4">
                        <p className="font-semibold">{policy.policy_name}</p>
                        <p className="mt-1 text-xs text-muted">{policy.company_name}</p>
                      </td>
                      <td className="px-4 py-4">{policyTypeLabels[policy.policy_type] ?? "Other"}</td>
                      <td className="px-4 py-4">
                        {policy.coverage_amount === null
                          ? "—"
                          : formatRupees(policy.coverage_amount)}
                      </td>
                      <td className="px-4 py-4">
                        <p className="font-medium">{formatRupees(policy.premium_amount)}</p>
                        <p className="mt-1 text-xs text-muted">
                          {frequencyLabels[policy.premium_frequency] ?? policy.premium_frequency}
                        </p>
                      </td>
                      <td className="px-4 py-4 font-medium">{formatRupees(policy.paid_amount)}</td>
                      <td className="px-4 py-4 font-medium">
                        {policy.policy_type !== "life" ||
                        policy.remaining_premium_amount === null
                          ? "—"
                          : formatRupees(policy.remaining_premium_amount)}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        {policy.policy_type === "life" && policy.maturity_date
                          ? formatTransactionDate(policy.maturity_date)
                          : "—"}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        {policy.policy_type !== "life" ||
                        policy.maturity_amount === null
                          ? "—"
                          : formatRupees(policy.maturity_amount)}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        {policy.renewal_date
                          ? formatTransactionDate(policy.renewal_date)
                          : "—"}
                      </td>
                      <td className="px-5 py-4">
                        <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${policy.status === "active" ? "bg-primary-soft text-primary" : "bg-background text-muted"}`}>
                          {policy.status === "active" ? "Active" : "Expired"}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <Link
                          href={`/insurance/${policy.id}/edit`}
                          aria-label={`Edit ${policy.policy_name}`}
                          title="Edit policy"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border text-muted transition hover:bg-primary-soft hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                        >
                          <Pencil aria-hidden="true" size={16} />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function SummaryCard({ label, amount }: { label: string; amount: string }) {
  return (
    <article className="rounded-2xl border border-border bg-surface p-4 sm:p-5">
      <p className="text-xs font-medium text-muted">{label}</p>
      <p className="mt-2 text-xl font-semibold tracking-tight">{amount}</p>
    </article>
  );
}

function LedgerFallback() {
  return (
    <div aria-busy="true" className="rounded-3xl border border-border bg-surface p-8 text-sm text-muted">
      Loading insurance policies…
    </div>
  );
}
