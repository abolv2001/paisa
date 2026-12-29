import "server-only";
import { createClient } from "@/lib/supabase/server";
import { moneyToPaise } from "@/lib/finance/money";
import { getCurrentIstYearMonth } from "@/lib/finance/report-period";

export const MONTHLY_CREDIT_LIMIT_RUPEES = "5000.00";
export const MONTHLY_CREDIT_LIMIT_PAISE = BigInt("500000");

export type MoneyCreditItem = {
  id: string;
  personName: string;
  amount: string;
  paidAmount: string;
  remainingAmount: string;
  creditDate: string;
  dueDate: string | null;
  paymentMode: string;
  purpose: string;
  notes: string | null;
};

export type MoneyCreditLedgerData = {
  tableMissing: boolean;
  currentMonth: string;
  currentMonthBorrowed: string;
  limitExceeded: boolean;
  totalBorrowed: string;
  totalReturned: string;
  totalRemaining: string;
  items: MoneyCreditItem[];
};

function formatPaise(value: bigint) {
  const neg = value < BigInt("0");
  const abs = neg ? -value : value;
  return `${neg ? "-" : ""}${abs / BigInt("100")}.${(abs % BigInt("100"))
    .toString()
    .padStart(2, "0")}`;
}

function isMissingCreditTable(error: { code?: string; message?: string } | null) {
  if (!error) return false;
  return (
    error.code === "PGRST205" ||
    error.code === "42P01" ||
    (error.message?.includes("money_credits") ?? false)
  );
}

export async function getMoneyCreditLedger(): Promise<MoneyCreditLedgerData> {
  const supabase = await createClient();
  const { year, month } = getCurrentIstYearMonth();
  const currentMonth = `${year}-${String(month).padStart(2, "0")}`;

  const { data: credits, error } = await supabase
    .from("money_credits")
    .select(
      "id, person_name, amount, credit_date, due_date, payment_mode, purpose, notes"
    )
    .is("deleted_at", null)
    .order("credit_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) {
    if (isMissingCreditTable(error)) {
      return {
        tableMissing: true,
        currentMonth,
        currentMonthBorrowed: "0.00",
        limitExceeded: false,
        totalBorrowed: "0.00",
        totalReturned: "0.00",
        totalRemaining: "0.00",
        items: [],
      };
    }
    throw error;
  }

  const creditRows = credits ?? [];
  const creditIds = creditRows.map((c) => c.id);

  const { data: repayments, error: repError } = creditIds.length
    ? await supabase
        .from("money_credit_repayments")
        .select("credit_id, amount_paid")
        .in("credit_id", creditIds)
        .is("deleted_at", null)
    : { data: [], error: null };

  if (repError) {
    throw repError;
  }

  const paidByCredit = new Map<string, bigint>();
  for (const r of repayments ?? []) {
    const amt = moneyToPaise(String(r.amount_paid)) ?? BigInt("0");
    paidByCredit.set(r.credit_id, (paidByCredit.get(r.credit_id) ?? BigInt("0")) + amt);
  }

  let currentMonthPaise = BigInt("0");
  let totalBorrowedPaise = BigInt("0");
  let totalReturnedPaise = BigInt("0");
  let totalRemainingPaise = BigInt("0");

  const items: MoneyCreditItem[] = creditRows.map((row) => {
    const amountPaise = moneyToPaise(String(row.amount)) ?? BigInt("0");
    const paidPaise = paidByCredit.get(row.id) ?? BigInt("0");
    const remainingPaise =
      amountPaise > paidPaise ? amountPaise - paidPaise : BigInt("0");

    totalBorrowedPaise += amountPaise;
    totalReturnedPaise += paidPaise;
    totalRemainingPaise += remainingPaise;

    if (row.credit_date.startsWith(currentMonth)) {
      currentMonthPaise += amountPaise;
    }

    return {
      id: row.id,
      personName: row.person_name,
      amount: formatPaise(amountPaise),
      paidAmount: formatPaise(paidPaise),
      remainingAmount: formatPaise(remainingPaise),
      creditDate: row.credit_date,
      dueDate: row.due_date,
      paymentMode: row.payment_mode,
      purpose: row.purpose,
      notes: row.notes,
    };
  });

  return {
    tableMissing: false,
    currentMonth,
    currentMonthBorrowed: formatPaise(currentMonthPaise),
    limitExceeded: currentMonthPaise > MONTHLY_CREDIT_LIMIT_PAISE,
    totalBorrowed: formatPaise(totalBorrowedPaise),
    totalReturned: formatPaise(totalReturnedPaise),
    totalRemaining: formatPaise(totalRemainingPaise),
    items,
  };
}
