export type FinanceTransactionType = "income" | "expense";

export const DEFAULT_TRANSACTION_CATEGORIES: Record<
  FinanceTransactionType,
  readonly string[]
> = {
  income: ["Business", "Investments", "Gifts", "Refunds", "Other"],
  expense: [
    "Food",
    "Housing",
    "Transport",
    "Utilities",
    "Healthcare",
    "Education",
    "Loan Payment",
    "Insurance Payment",
    "Chitty Payment",
    "Savings",
    "Shopping",
    "Entertainment",
    "Other",
  ],
};

export const PAYMENT_MODES = {
  cash: "Cash",
  upi: "UPI",
  bank_transfer: "Bank transfer",
  card: "Card",
  other: "Other",
} as const;

export const TRANSACTION_PAYMENT_MODES = {
  sib: "SIB",
  kotak: "KOTAK",
  canara: "CANARA",
  cash: "CASH",
} as const;

export type PaymentMode = keyof typeof PAYMENT_MODES;
