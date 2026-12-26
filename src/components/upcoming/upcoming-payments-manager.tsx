"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Download,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import {
  addUpcomingPaymentAction,
  deleteUpcomingPaymentAction,
  importMonthlyCommitmentsAction,
  markUpcomingPaymentAction,
  resetUpcomingPaymentAction,
} from "@/app/actions/upcoming";
import { formatRupees, formatTransactionDate } from "@/lib/finance/format";
import { formatMonthLabel } from "@/lib/finance/report-period";
import { TRANSACTION_PAYMENT_MODES } from "@/lib/finance/categories";
import {
  UPCOMING_CATEGORIES,
  type UpcomingPaymentsData,
} from "@/lib/finance/upcoming-types";
import { ProgressMeter } from "@/components/reports/report-charts";

export function UpcomingPaymentsManager({
  data,
}: {
  data: UpcomingPaymentsData;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [toast, setToast] = useState<{ ok: boolean; message: string } | null>(null);

  const [monthInput, setMonthInput] = useState(data.targetMonth);
  const [purpose, setPurpose] = useState("");
  const [category, setCategory] = useState<string>(UPCOMING_CATEGORIES[0]);
  const [amount, setAmount] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [notes, setNotes] = useState("");

  const [customPayId, setCustomPayId] = useState<string | null>(null);
  const [customPayAmount, setCustomPayAmount] = useState("");
  const [rowModes, setRowModes] = useState<Record<string, string>>({});

  function getRowMode(id: string) {
    return rowModes[id] ?? "sib";
  }

  function handleMonthChange(nextMonth: string) {
    setMonthInput(nextMonth);
    if (/^\d{4}-\d{2}$/.test(nextMonth)) {
      startTransition(() => {
        router.push(`/upcoming?month=${nextMonth}`);
      });
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">
            Monthly Commitment Planner
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
            Upcoming Payments
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            Plan mandatory monthly commitments for{" "}
            <span className="font-semibold text-foreground">
              {formatMonthLabel(data.targetMonth)}
            </span>{" "}
            and track full or partial payments.
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-2.5">
          <div className="space-y-1">
            <label htmlFor="upcoming-month" className="block text-xs font-medium text-muted">
              Target Month
            </label>
            <input
              id="upcoming-month"
              type="month"
              value={monthInput}
              onChange={(e) => handleMonthChange(e.target.value)}
              className="min-h-10 rounded-xl border border-border bg-surface px-3 text-sm text-foreground outline-none focus-visible:border-primary"
            />
          </div>

          <button
            type="button"
            disabled={isPending || data.tableMissing}
            onClick={() =>
              startTransition(async () => {
                const res = await importMonthlyCommitmentsAction(data.targetMonth);
                setToast(res);
              })
            }
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-border bg-surface px-4 text-sm font-semibold transition hover:bg-primary-soft disabled:opacity-50"
          >
            <Download size={15} className="text-primary" />
            Import Active EMIs &amp; Chitties
          </button>
        </div>
      </header>

      {data.tableMissing && (
        <div
          role="alert"
          className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-200"
        >
          Run the new SQL migration{" "}
          <code className="font-mono font-semibold">
            supabase/migrations/20261226124500_upcoming_payments.sql
          </code>{" "}
          in Supabase SQL Editor to enable saving upcoming monthly payments.
        </div>
      )}

      {toast && (
        <div
          role="status"
          className={`flex items-center gap-2 rounded-2xl border px-4 py-3 text-sm ${
            toast.ok
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
              : "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300"
          }`}
        >
          {toast.ok ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
          {toast.message}
        </div>
      )}

      {/* Monthly Analysis Summary */}
      <section aria-label="Monthly upcoming summary" className="space-y-4">
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Total Mandatory Planned"
            value={formatRupees(data.summary.totalPlanned)}
            sub={`${data.items.length} item(s)`}
          />
          <StatCard
            label="Already Paid"
            value={formatRupees(data.summary.totalPaid)}
            sub={`${data.summary.paidCount} full · ${data.summary.partialCount} partial`}
            tone="positive"
          />
          <StatCard
            label="Remaining to Pay"
            value={formatRupees(data.summary.totalRemaining)}
            sub={`${data.summary.pendingCount + data.summary.partialCount} remaining`}
            tone="negative"
          />
          <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
            <p className="text-xs font-medium text-muted">Monthly Progress</p>
            <p className="mt-1.5 text-xl font-bold">{data.summary.completionPct}%</p>
            <div className="mt-2.5">
              <ProgressMeter
                label="Paid vs Planned"
                valueLabel={`${formatRupees(data.summary.totalPaid)}`}
                percentage={data.summary.completionPct}
              />
            </div>
          </div>
        </div>

        {data.categoryBreakdown.length > 0 && (
          <div className="flex flex-wrap gap-2.5 rounded-2xl border border-border bg-surface px-5 py-3.5">
            <span className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-muted uppercase">
              <CalendarClock size={14} className="text-primary" />
              By Category:
            </span>
            {data.categoryBreakdown.map((cat) => (
              <span
                key={cat.category}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-1 text-xs font-semibold"
              >
                <span className="text-muted">{cat.category}:</span>
                <span>{formatRupees(cat.planned)}</span>
              </span>
            ))}
          </div>
        )}
      </section>

      {/* Add New Upcoming Payment Form */}
      <section className="rounded-3xl border border-border bg-surface p-5 shadow-xs sm:p-6">
        <h2 className="text-base font-semibold">Add Mandatory Payment</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            startTransition(async () => {
              const res = await addUpcomingPaymentAction({
                targetMonth: data.targetMonth,
                purpose,
                category,
                amount,
                dueDate,
                notes,
              });
              setToast(res);
              if (res.ok) {
                setPurpose("");
                setAmount("");
                setDueDate("");
                setNotes("");
              }
            });
          }}
          className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
        >
          <div className="space-y-1 lg:col-span-2">
            <label htmlFor="up-purpose" className="text-xs font-medium text-muted">
              Purpose
            </label>
            <input
              id="up-purpose"
              type="text"
              required
              autoComplete="off"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="Enter purpose"
              className="min-h-10 w-full rounded-xl border border-border bg-background px-3 text-sm outline-none focus-visible:border-primary"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="up-category" className="text-xs font-medium text-muted">
              Category
            </label>
            <select
              id="up-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="min-h-10 w-full rounded-xl border border-border bg-background px-3 text-sm outline-none focus-visible:border-primary"
            >
              {UPCOMING_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="up-amount" className="text-xs font-medium text-muted">
              Amount (₹)
            </label>
            <input
              id="up-amount"
              type="text"
              inputMode="decimal"
              required
              autoComplete="off"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className="min-h-10 w-full rounded-xl border border-border bg-background px-3 text-sm outline-none focus-visible:border-primary"
            />
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={isPending || data.tableMissing}
              className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
            >
              <Plus size={16} />
              Add Item
            </button>
          </div>
        </form>
      </section>

      {/* Upcoming Payments Table */}
      <section className="overflow-hidden rounded-3xl border border-border bg-surface shadow-xs">
        <div className="border-b border-border px-5 py-4">
          <h2 className="text-base font-semibold">
            {formatMonthLabel(data.targetMonth)} Payment Checklist
          </h2>
        </div>

        {data.items.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="font-medium">No upcoming payments added for this month</p>
            <p className="mt-1.5 text-sm text-muted">
              Add items above or click &ldquo;Import Active EMIs &amp; Chitties&rdquo; to populate your mandatory monthly list.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="border-b border-border bg-background/60 text-xs font-semibold tracking-wider text-muted uppercase">
                <tr>
                  <th className="px-4 py-3.5">Purpose</th>
                  <th className="px-4 py-3.5">Category</th>
                  <th className="px-4 py-3.5 text-right">Planned</th>
                  <th className="px-4 py-3.5 text-right">Paid / Remaining</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-right">Mark Payment</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.items.map((item) => {
                  const isPaid = item.status === "paid";
                  const isPartial = item.status === "partial";

                  return (
                    <tr key={item.id} className="align-middle hover:bg-primary-soft/20">
                      <td className="px-4 py-3.5">
                        <p className={`font-medium ${isPaid ? "line-through text-muted" : ""}`}>
                          {item.purpose}
                        </p>
                        {item.dueDate && (
                          <p className="mt-0.5 text-xs text-muted">
                            Due {formatTransactionDate(item.dueDate)}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="rounded-lg border border-border bg-background px-2.5 py-1 text-xs font-medium">
                          {item.category}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-semibold">
                        {formatRupees(item.plannedAmount)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right text-xs">
                        <p className="font-semibold text-emerald-700 dark:text-emerald-400">
                          Paid: {formatRupees(item.paidAmount)}
                        </p>
                        <p className="text-muted">
                          Left: {formatRupees(item.remainingAmount)}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                            isPaid
                              ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                              : isPartial
                                ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                                : "bg-rose-500/12 text-rose-700 dark:text-rose-300"
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        {customPayId === item.id ? (
                          <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                            <select
                              aria-label={`Account for ${item.purpose}`}
                              value={getRowMode(item.id)}
                              onChange={(e) =>
                                setRowModes((prev) => ({
                                  ...prev,
                                  [item.id]: e.target.value,
                                }))
                              }
                              className="min-h-7 rounded-lg border border-border bg-background px-2 text-xs font-semibold outline-none focus-visible:border-primary"
                            >
                              {Object.entries(TRANSACTION_PAYMENT_MODES).map(
                                ([val, label]) => (
                                  <option key={val} value={val}>
                                    {label}
                                  </option>
                                )
                              )}
                            </select>
                            <input
                              type="text"
                              inputMode="decimal"
                              placeholder="Amount"
                              value={customPayAmount}
                              onChange={(e) => setCustomPayAmount(e.target.value)}
                              className="w-24 rounded-lg border border-border bg-background px-2.5 py-1 text-xs outline-none focus-visible:border-primary"
                            />
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() =>
                                startTransition(async () => {
                                  const res = await markUpcomingPaymentAction({
                                    id: item.id,
                                    mode: "custom",
                                    customAmount: customPayAmount,
                                    paymentMode: getRowMode(item.id),
                                  });
                                  setToast(res);
                                  if (res.ok) {
                                    setCustomPayId(null);
                                    setCustomPayAmount("");
                                  }
                                })
                              }
                              className="rounded-lg bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setCustomPayId(null)}
                              className="rounded-lg border border-border px-2 py-1 text-xs"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                            {!isPaid && (
                              <>
                                <select
                                  aria-label={`Account for ${item.purpose}`}
                                  value={getRowMode(item.id)}
                                  onChange={(e) =>
                                    setRowModes((prev) => ({
                                      ...prev,
                                      [item.id]: e.target.value,
                                    }))
                                  }
                                  className="min-h-7 rounded-lg border border-border bg-background px-2 text-xs font-semibold outline-none focus-visible:border-primary"
                                >
                                  {Object.entries(TRANSACTION_PAYMENT_MODES).map(
                                    ([val, label]) => (
                                      <option key={val} value={val}>
                                        {label}
                                      </option>
                                    )
                                  )}
                                </select>
                                <button
                                  type="button"
                                  disabled={isPending}
                                  onClick={() =>
                                    startTransition(async () => {
                                      const res = await markUpcomingPaymentAction({
                                        id: item.id,
                                        mode: "full",
                                        paymentMode: getRowMode(item.id),
                                      });
                                      setToast(res);
                                    })
                                  }
                                  className="rounded-lg bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground hover:opacity-90"
                                >
                                  Full Paid
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCustomPayId(item.id);
                                    setCustomPayAmount("");
                                  }}
                                  className="rounded-lg border border-border bg-background px-2.5 py-1 text-xs font-semibold hover:bg-primary-soft"
                                >
                                  Custom
                                </button>
                              </>
                            )}
                            {item.status !== "pending" && (
                              <button
                                type="button"
                                title="Reset to pending"
                                onClick={() =>
                                  startTransition(async () => {
                                    const res = await resetUpcomingPaymentAction(item.id);
                                    setToast(res);
                                  })
                                }
                                className="rounded-lg border border-border bg-background p-1.5 text-muted hover:text-foreground"
                              >
                                <RotateCcw size={13} />
                              </button>
                            )}
                            <button
                              type="button"
                              title="Delete"
                              onClick={() =>
                                startTransition(async () => {
                                  const res = await deleteUpcomingPaymentAction(item.id);
                                  setToast(res);
                                })
                              }
                              className="rounded-lg border border-border bg-background p-1.5 text-rose-600 hover:bg-rose-500/10"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function StatCard({
  label,
  value,
  sub,
  tone = "neutral",
}: {
  label: string;
  value: string;
  sub: string;
  tone?: "positive" | "negative" | "neutral";
}) {
  return (
    <article className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
      <p className="text-xs font-medium text-muted">{label}</p>
      <p
        className={`mt-1.5 text-xl font-bold tracking-tight ${
          tone === "positive"
            ? "text-emerald-700 dark:text-emerald-400"
            : tone === "negative"
              ? "text-rose-700 dark:text-rose-400"
              : ""
        }`}
      >
        {value}
      </p>
      <p className="mt-1 text-xs text-muted">{sub}</p>
    </article>
  );
}
