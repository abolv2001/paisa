import "server-only";
import { createClient } from "@/lib/supabase/server";

export type LoanSummary = {
  id: string;
  loan_type: string;
  lender_name: string;
  principal_amount: string | number;
  emi_amount: string | number;
  annual_interest_rate: string | number | null;
  interest_method: string | null;
  total_tenure_months: number;
  remaining_tenure_months: number;
  emi_due_day: number | null;
  start_date: string;
  status: string;
  outstanding_balance: string | number;
};

export type LoanPayment = {
  id: string;
  amount: string | number;
  principal_paid: string | number;
  interest_paid: string | number;
  payment_date: string;
  payment_mode: string | null;
  transaction_reference: string | null;
  payment_status: string;
};

export type LoanDetail = LoanSummary & {
  account_number: string | null;
  end_date: string | null;
  processing_fees: string | number;
  other_charges: string | number;
  notes: string | null;
  payments: LoanPayment[];
};

type LoanBalanceRow = {
  id: string;
  outstanding_balance: string | number;
};

function isPaidOff(balance: string | number) {
  const value = String(balance);
  return value.startsWith("-") || /^0(?:\.0+)?$/.test(value);
}

export function getLoanDisplayStatus(loan: Pick<LoanSummary, "status" | "outstanding_balance">) {
  return loan.status === "closed" || isPaidOff(loan.outstanding_balance)
    ? "Closed"
    : "Active";
}

export async function getLoans() {
  const supabase = await createClient();
  const { data: loans, error } = await supabase
    .from("loans")
    .select(
      "id, loan_type, lender_name, principal_amount, emi_amount, annual_interest_rate, interest_method, total_tenure_months, remaining_tenure_months, emi_due_day, start_date, status"
    )
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

  if (error) {
    throw error;
  }
  if (!loans?.length) {
    return [];
  }

  const { data: balances, error: balanceError } = await supabase
    .from("loan_balances")
    .select("id, outstanding_balance")
    .in(
      "id",
      loans.map((loan) => loan.id)
    );

  if (balanceError) {
    throw balanceError;
  }

  const balanceByLoan = new Map(
    (balances as LoanBalanceRow[] | null)?.map((item) => [
      item.id,
      item.outstanding_balance,
    ])
  );

  return loans.map((loan) => {
    const outstandingBalance = balanceByLoan.get(loan.id);
    if (outstandingBalance === undefined) {
      throw new Error(`Loan ${loan.id} has no readable balance.`);
    }

    return { ...loan, outstanding_balance: outstandingBalance };
  }) satisfies LoanSummary[];
}

export async function getLoanDetail(loanId: string): Promise<LoanDetail | null> {
  const supabase = await createClient();
  const { data: loan, error } = await supabase
    .from("loans")
    .select(
      "id, loan_type, lender_name, account_number, principal_amount, annual_interest_rate, interest_method, emi_amount, emi_due_day, total_tenure_months, remaining_tenure_months, start_date, end_date, processing_fees, other_charges, status, notes"
    )
    .eq("id", loanId)
    .is("deleted_at", null)
    .maybeSingle();

  if (error) {
    throw error;
  }
  if (!loan) {
    return null;
  }

  const [{ data: balance, error: balanceError }, { data: payments, error: paymentError }] =
    await Promise.all([
      supabase
        .from("loan_balances")
        .select("outstanding_balance")
        .eq("id", loanId)
        .maybeSingle(),
      supabase
        .from("loan_payments")
        .select(
          "id, amount, principal_paid, interest_paid, payment_date, payment_mode, transaction_reference, payment_status"
        )
        .eq("loan_id", loanId)
        .is("deleted_at", null)
        .order("payment_date", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(50),
    ]);

  if (balanceError) {
    throw balanceError;
  }
  if (paymentError) {
    throw paymentError;
  }
  if (!balance) {
    throw new Error(`Loan ${loanId} has no readable balance.`);
  }

  return {
    ...loan,
    outstanding_balance: balance.outstanding_balance,
    payments: payments ?? [],
  } satisfies LoanDetail;
}

export const LOAN_TYPE_LABELS: Record<string, string> = {
  personal: "Personal",
  vehicle: "Vehicle",
  home: "Home",
  gold: "Gold",
  credit_card: "Credit card",
  friends_family: "Friends or family",
  bank: "Bank",
  other: "Other",
};
