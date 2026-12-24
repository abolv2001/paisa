import { Suspense } from "react";
import Link from "next/link";
import { io } from "next/cache";
import { HandCoins, Plus } from "lucide-react";
import { formatRupees, formatTransactionDate } from "@/lib/finance/transactions";
import { sumMoneyAmounts } from "@/lib/finance/money";
import { getLendingLedger } from "@/lib/finance/managed-ledgers";
import { PAYMENT_MODES, TRANSACTION_PAYMENT_MODES } from "@/lib/finance/categories";

export default function LendingPage() {
  return (
    <Suspense fallback={<LedgerFallback />}>
      <LendingLedger />
    </Suspense>
  );
}

async function LendingLedger() {
  await io();
  const records = await getLendingLedger();
  const totalLent = sumMoneyAmounts(records.map((record) => record.amount_lent));
  const totalReceived = sumMoneyAmounts(
    records.map((record) => record.amount_received)
  );
  const totalRemaining = sumMoneyAmounts(
    records.map((record) => record.remaining_amount)
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">
            Lending records
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
            Money Lent
          </h1>
          <p className="mt-2 text-sm text-muted">
            Track who you lent money to, when, and the expected return date.
          </p>
        </div>
        <Link
          href="/lending/new"
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
        >
          <Plus aria-hidden="true" size={17} />
          Add money lent
        </Link>
      </header>

      {records.length === 0 ? (
        <section className="rounded-3xl border border-dashed border-border bg-surface px-6 py-12 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-soft text-primary">
            <HandCoins aria-hidden="true" size={23} />
          </span>
          <h2 className="mt-4 font-semibold">No lending records</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">
            Add a record when you lend money to someone.
          </p>
          <Link
            href="/lending/new"
            className="mt-5 inline-flex min-h-10 items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground"
          >
            Add your first record
          </Link>
        </section>
      ) : (
        <>
          <section aria-label="Money lent totals" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <SummaryCard label="Total lent" amount={totalLent} />
            <SummaryCard label="Total returned" amount={totalReceived} />
            <SummaryCard label="Still to receive" amount={totalRemaining} />
            <SummaryCard
              label="Lending records"
              amount={String(records.length)}
              isCurrency={false}
            />
          </section>

          <section aria-label="Money lent ledger" className="overflow-hidden rounded-3xl border border-border bg-surface">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1200px] text-left text-sm">
                <thead className="border-b border-border bg-background text-xs text-muted">
                  <tr>
                    <th scope="col" className="px-5 py-3 font-medium">Borrower</th>
                    <th scope="col" className="px-4 py-3 font-medium">Amount lent</th>
                    <th scope="col" className="px-4 py-3 font-medium">Returned</th>
                    <th scope="col" className="px-4 py-3 font-medium">Remaining</th>
                    <th scope="col" className="px-4 py-3 font-medium">Date lent</th>
                    <th scope="col" className="px-4 py-3 font-medium">Expected return</th>
                    <th scope="col" className="px-4 py-3 font-medium">Paid via</th>
                    <th scope="col" className="px-5 py-3 font-medium">Notes</th>
                    <th scope="col" className="px-5 py-3 font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {records.map((record) => (
                    <tr key={record.id} className="align-middle">
                      <td className="px-5 py-4 font-semibold">{record.person_name}</td>
                      <td className="px-4 py-4 font-medium">{formatRupees(record.amount_lent)}</td>
                      <td className="px-4 py-4">{formatRupees(record.amount_received)}</td>
                      <td className="px-4 py-4 font-medium">{formatRupees(record.remaining_amount)}</td>
                      <td className="px-4 py-4 whitespace-nowrap">{formatTransactionDate(record.lent_date)}</td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        {record.expected_return_date
                          ? formatTransactionDate(record.expected_return_date)
                          : "—"}
                      </td>
                      <td className="px-4 py-4">{paymentModeLabel(record.payment_mode)}</td>
                      <td className="max-w-56 truncate px-5 py-4 text-muted" title={record.notes ?? undefined}>
                        {record.notes || "—"}
                      </td>
                      <td className="px-5 py-4">
                        {record.remaining_amount === "0.00" ? (
                          <span className="text-xs font-medium text-muted">Fully returned</span>
                        ) : (
                          <Link
                            href={`/lending/${record.id}/repayments/new`}
                            className="inline-flex min-h-9 items-center justify-center whitespace-nowrap rounded-lg border border-border px-3 text-xs font-semibold transition hover:bg-primary-soft"
                          >
                            Record return
                          </Link>
                        )}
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

function paymentModeLabel(value: string | null) {
  if (!value) {
    return "—";
  }
  if (Object.hasOwn(TRANSACTION_PAYMENT_MODES, value)) {
    return TRANSACTION_PAYMENT_MODES[
      value as keyof typeof TRANSACTION_PAYMENT_MODES
    ];
  }
  if (Object.hasOwn(PAYMENT_MODES, value)) {
    return PAYMENT_MODES[value as keyof typeof PAYMENT_MODES];
  }
  return value;
}

function SummaryCard({
  label,
  amount,
  isCurrency = true,
}: {
  label: string;
  amount: string;
  isCurrency?: boolean;
}) {
  return (
    <article className="rounded-2xl border border-border bg-surface p-4 sm:p-5">
      <p className="text-xs font-medium text-muted">{label}</p>
      <p className="mt-2 text-xl font-semibold tracking-tight">
        {isCurrency ? formatRupees(amount) : amount}
      </p>
    </article>
  );
}

function LedgerFallback() {
  return (
    <div aria-busy="true" className="rounded-3xl border border-border bg-surface p-8 text-sm text-muted">
      Loading lending records…
    </div>
  );
}
