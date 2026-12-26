import "server-only";
import { createClient } from "@/lib/supabase/server";
import { moneyToPaise } from "@/lib/finance/money";
import type {
  UpcomingCategorySummary,
  UpcomingPaymentItem,
  UpcomingPaymentsData,
} from "@/lib/finance/upcoming-types";

export type {
  UpcomingCategorySummary,
  UpcomingPaymentItem,
  UpcomingPaymentsData,
};

function formatPaise(value: bigint) {
  const negative = value < BigInt("0");
  const abs = negative ? -value : value;
  return `${negative ? "-" : ""}${abs / BigInt("100")}.${(abs % BigInt("100"))
    .toString()
    .padStart(2, "0")}`;
}

export function getDefaultUpcomingMonth() {
  const parts = new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "2-digit",
    timeZone: "Asia/Kolkata",
  }).formatToParts(new Date());
  const year = Number(parts.find((p) => p.type === "year")?.value ?? "2026");
  const month = Number(parts.find((p) => p.type === "month")?.value ?? "1");
  const nextMonth = month === 12 ? 1 : month + 1;
  const nextYear = month === 12 ? year + 1 : year;
  return `${nextYear}-${String(nextMonth).padStart(2, "0")}`;
}

export async function getUpcomingPaymentsForMonth(
  targetMonth: string
): Promise<UpcomingPaymentsData> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("upcoming_payments")
    .select(
      "id, target_month, purpose, category, planned_amount, paid_amount, due_date, status, notes"
    )
    .eq("target_month", targetMonth)
    .is("deleted_at", null)
    .order("status", { ascending: true })
    .order("due_date", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: false });

  if (error) {
    if (
      error.code === "PGRST205" ||
      error.code === "42P01" ||
      error.message?.includes("upcoming_payments")
    ) {
      return {
        targetMonth,
        tableMissing: true,
        items: [],
        summary: {
          totalPlanned: "0.00",
          totalPaid: "0.00",
          totalRemaining: "0.00",
          completionPct: 0,
          pendingCount: 0,
          partialCount: 0,
          paidCount: 0,
        },
        categoryBreakdown: [],
      };
    }
    throw error;
  }

  let totalPlanned = BigInt("0");
  let totalPaid = BigInt("0");
  let pendingCount = 0;
  let partialCount = 0;
  let paidCount = 0;

  const byCategory = new Map<
    string,
    { planned: bigint; paid: bigint; remaining: bigint }
  >();

  const items: UpcomingPaymentItem[] = (data ?? []).map((row) => {
    const planned = moneyToPaise(String(row.planned_amount)) ?? BigInt("0");
    const paid = moneyToPaise(String(row.paid_amount)) ?? BigInt("0");
    const remaining = planned > paid ? planned - paid : BigInt("0");

    totalPlanned += planned;
    totalPaid += paid;

    if (row.status === "paid") paidCount += 1;
    else if (row.status === "partial") partialCount += 1;
    else pendingCount += 1;

    const existing = byCategory.get(row.category) ?? {
      planned: BigInt("0"),
      paid: BigInt("0"),
      remaining: BigInt("0"),
    };
    byCategory.set(row.category, {
      planned: existing.planned + planned,
      paid: existing.paid + paid,
      remaining: existing.remaining + remaining,
    });

    return {
      id: row.id,
      targetMonth: row.target_month,
      purpose: row.purpose,
      category: row.category,
      plannedAmount: formatPaise(planned),
      paidAmount: formatPaise(paid),
      remainingAmount: formatPaise(remaining),
      dueDate: row.due_date,
      status: row.status as "pending" | "partial" | "paid",
      notes: row.notes,
    };
  });

  const totalRemaining =
    totalPlanned > totalPaid ? totalPlanned - totalPaid : BigInt("0");
  const completionPct =
    totalPlanned > BigInt("0")
      ? Math.min(100, Number((Number(totalPaid) / Number(totalPlanned)) * 100))
      : 0;

  const categoryBreakdown: UpcomingCategorySummary[] = [...byCategory.entries()]
    .map(([category, vals]) => ({
      category,
      planned: formatPaise(vals.planned),
      paid: formatPaise(vals.paid),
      remaining: formatPaise(vals.remaining),
    }))
    .sort((a, b) => {
      const diff =
        (moneyToPaise(b.planned) ?? BigInt("0")) -
        (moneyToPaise(a.planned) ?? BigInt("0"));
      return diff > BigInt("0") ? 1 : diff < BigInt("0") ? -1 : 0;
    });

  return {
    targetMonth,
    tableMissing: false,
    items,
    summary: {
      totalPlanned: formatPaise(totalPlanned),
      totalPaid: formatPaise(totalPaid),
      totalRemaining: formatPaise(totalRemaining),
      completionPct: Number(completionPct.toFixed(1)),
      pendingCount,
      partialCount,
      paidCount,
    },
    categoryBreakdown,
  };
}
