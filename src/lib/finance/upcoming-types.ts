export const UPCOMING_CATEGORIES = [
  "Home / Family",
  "Loan EMI",
  "Chitty",
  "Insurance",
  "Debt Return",
  "Rent",
  "Bills & Utilities",
  "Groceries & Food",
  "Education",
  "Medical & Healthcare",
  "Transport & Fuel",
  "Credit Card Bill",
  "Subscriptions",
  "Savings / Investment",
  "Other",
] as const;

export type UpcomingPaymentItem = {
  id: string;
  targetMonth: string;
  purpose: string;
  category: string;
  plannedAmount: string;
  paidAmount: string;
  remainingAmount: string;
  dueDate: string | null;
  status: "pending" | "partial" | "paid";
  notes: string | null;
};

export type UpcomingCategorySummary = {
  category: string;
  planned: string;
  paid: string;
  remaining: string;
};

export type UpcomingPaymentsData = {
  targetMonth: string;
  tableMissing: boolean;
  items: UpcomingPaymentItem[];
  summary: {
    totalPlanned: string;
    totalPaid: string;
    totalRemaining: string;
    completionPct: number;
    pendingCount: number;
    partialCount: number;
    paidCount: number;
  };
  categoryBreakdown: UpcomingCategorySummary[];
};
