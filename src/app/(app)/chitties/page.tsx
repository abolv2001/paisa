import { Suspense } from "react";
import Link from "next/link";
import { io } from "next/cache";
import { Coins, Plus } from "lucide-react";
import { formatRupees, formatTransactionDate } from "@/lib/finance/transactions";
import { sumMoneyAmounts } from "@/lib/finance/money";
import { getChittyLedger } from "@/lib/finance/managed-ledgers";

export default function ChittiesPage() {
  return (
    <Suspense fallback={<LedgerFallback />}>
      <ChittyLedger />
    </Suspense>
  );
}

async function ChittyLedger() {
  await io();
  const chitties = await getChittyLedger();
  const activeChitties = chitties.filter((chitty) => chitty.status === "active");
  const monthlyCommitment = sumMoneyAmounts(
    activeChitties.map((chitty) => chitty.monthly_installment)
  );
  const totalPaid = sumMoneyAmounts(chitties.map((chitty) => chitty.paid_amount));

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">
            Chitty records
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
            Chitty
          </h1>
          <p className="mt-2 text-sm text-muted">
            Track chitty installments, total paid, and active monthly commitments.
          </p>
        </div>
        <Link
          href="/chitties/payments/new"
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
        >
          <Plus aria-hidden="true" size={17} />
          Add chitty payment
        </Link>
      </header>

      {chitties.length === 0 ? (
        <section className="rounded-3xl border border-dashed border-border bg-surface px-6 py-12 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-soft text-primary">
            <Coins aria-hidden="true" size={23} />
          </span>
          <h2 className="mt-4 font-semibold">No chitty records</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">
            Create a chitty while recording its first installment.
          </p>
          <Link
            href="/chitties/payments/new"
            className="mt-5 inline-flex min-h-10 items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground"
          >
            Add your first chitty
          </Link>
        </section>
      ) : (
        <>
          <section aria-label="Chitty totals" className="grid gap-3 sm:grid-cols-3">
            <SummaryCard label="Active chitties" amount={String(activeChitties.length)} />
            <SummaryCard label="Monthly commitment" amount={formatRupees(monthlyCommitment)} />
            <SummaryCard label="Total paid" amount={formatRupees(totalPaid)} />
          </section>

          <section aria-label="Chitty ledger" className="overflow-hidden rounded-3xl border border-border bg-surface">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead className="border-b border-border bg-background text-xs text-muted">
                  <tr>
                    <th scope="col" className="px-5 py-3 font-medium">Chitty</th>
                    <th scope="col" className="px-4 py-3 font-medium">Total amount</th>
                    <th scope="col" className="px-4 py-3 font-medium">Installment</th>
                    <th scope="col" className="px-4 py-3 font-medium">Total paid</th>
                    <th scope="col" className="px-4 py-3 font-medium">Tenure</th>
                    <th scope="col" className="px-4 py-3 font-medium">Period</th>
                    <th scope="col" className="px-5 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {chitties.map((chitty) => (
                    <tr key={chitty.id} className="align-middle">
                      <td className="px-5 py-4">
                        <p className="font-semibold">{chitty.name}</p>
                        <p className="mt-1 text-xs text-muted">Due day {chitty.due_day}</p>
                      </td>
                      <td className="px-4 py-4 font-medium">{formatRupees(chitty.total_amount)}</td>
                      <td className="px-4 py-4">{formatRupees(chitty.monthly_installment)}</td>
                      <td className="px-4 py-4 font-medium text-primary">{formatRupees(chitty.paid_amount)}</td>
                      <td className="px-4 py-4">{chitty.total_tenure_months} months</td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        {formatTransactionDate(chitty.start_date)} – {formatTransactionDate(chitty.end_date)}
                      </td>
                      <td className="px-5 py-4">
                        <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${chitty.status === "active" ? "bg-primary-soft text-primary" : "bg-background text-muted"}`}>
                          {chitty.status === "active" ? "Active" : "Completed"}
                        </span>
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
      Loading chitty records…
    </div>
  );
}
