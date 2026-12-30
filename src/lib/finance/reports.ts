import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getUserPaymentAccounts } from "@/lib/finance/accounts-server";
import { moneyToPaise } from "@/lib/finance/money";
import {
  formatMonthLabel,
  getTrailingMonths,
  listMonthsBetween,
  type ReportPeriod,
} from "@/lib/finance/report-period";

const PAGE_SIZE = 1000;

export type CategoryBreakdownItem = {
  id: string;
  name: string;
  amount: string;
};

export type MonthlyCashFlowPoint = {
  month: string;
  label: string;
  income: string;
  expenses: string;
  netSavings: string;
  savingsRate: number;
};

export type LoanAnalyticsItem = {
  id: string;
  lenderName: string;
  loanType: string;
  principalAmount: string;
  outstandingBalance: string;
  principalPaid: string;
  interestPaid: string;
  emiAmount: string;
  remainingMonths: number;
  totalMonths: number;
  status: "Active" | "Closed";
};

export type LoanRepaymentRecord = {
  id: string;
  loanId: string;
  lenderName: string;
  paymentDate: string;
  amount: string;
  principalPaid: string;
  interestPaid: string;
  paymentMode: string | null;
  status: string;
};

export type DebtReductionPoint = {
  month: string;
  label: string;
  cumulativePrincipalPaid: string;
  remainingPrincipal: string;
};

export type SavingsAccountItem = {
  id: string;
  accountName: string;
  bankName: string | null;
  accountType: string;
  currentBalance: string;
  status: string;
};

export type SavingsGrowthPoint = {
  month: string;
  label: string;
  balance: string;
};

export type ChittyAnalyticsItem = {
  id: string;
  name: string;
  totalAmount: string;
  monthlyInstallment: string;
  paidAmount: string;
  remainingCommitment: string;
  prizeAmount: string | null;
  dueDay: number;
  status: string;
};

export type PersonReceivableItem = {
  personId: string;
  personName: string;
  totalLent: string;
  totalReceived: string;
  outstanding: string;
};

export type InsurancePolicyItem = {
  id: string;
  policyName: string;
  companyName: string;
  policyType: string;
  coverageAmount: string | null;
  premiumAmount: string;
  premiumFrequency: string;
  annualEquivalent: string;
  paidAmount: string;
  renewalDate: string | null;
  status: string;
};

export type InsurancePaymentRecord = {
  id: string;
  policyId: string;
  policyName: string;
  paymentDate: string;
  amount: string;
  paymentMode: string | null;
};

export type NetWorthPoint = {
  month: string;
  label: string;
  assets: string;
  liabilities: string;
  netWorth: string;
};

export type FinancialInsight = {
  id: string;
  tone: "positive" | "warning" | "info";
  title: string;
  detail: string;
};

export type ExportTransactionRow = {
  date: string;
  type: string;
  category: string;
  description: string;
  mode: string;
  amount: string;
};

export type AnalyticsReport = {
  period: ReportPeriod;
  summary: {
    totalIncome: string;
    totalExpenses: string;
    netSavings: string;
    savingsRate: number;
    totalDebt: string;
    outstandingDebt: string;
    totalReceivables: string;
    netWorth: string;
  };
  accountBalances: Array<{
    mode: string;
    label: string;
    balance: string;
  }>;
  incomeAndExpense: {
    monthlySeries: MonthlyCashFlowPoint[];
    incomeSources: CategoryBreakdownItem[];
    expenseCategories: CategoryBreakdownItem[];
    averageMonthlyExpense: string;
    comparison: {
      previousLabel: string;
      previousIncome: string;
      previousExpenses: string;
      incomeChangePct: number | null;
      expenseChangePct: number | null;
    };
  };
  loans: {
    totalBorrowed: string;
    totalPrincipalRepaid: string;
    outstandingPrincipal: string;
    totalInterestPaid: string;
    totalMonthlyEmi: string;
    activeLoanCount: number;
    averageRemainingTenure: number | null;
    estimatedDebtFreeDate: string | null;
    items: LoanAnalyticsItem[];
    debtReductionSeries: DebtReductionPoint[];
    repaymentHistory: LoanRepaymentRecord[];
  };
  savingsAndChitty: {
    totalSavingsBalance: string;
    totalDepositsPeriod: string;
    totalWithdrawalsPeriod: string;
    savingsGrowthSeries: SavingsGrowthPoint[];
    accounts: SavingsAccountItem[];
    chittyContributionsPeriod: string;
    chittyContributionsTotal: string;
    chittyPrizeReceived: string;
    remainingChittyCommitment: string;
    activeChittyCount: number;
    chitties: ChittyAnalyticsItem[];
  };
  lending: {
    totalLent: string;
    totalReceived: string;
    outstandingReceivables: string;
    peopleCount: number;
    pendingAccountsCount: number;
    fullyRepaidCount: number;
    personWise: PersonReceivableItem[];
  };
  insurance: {
    activePoliciesCount: number;
    totalCoverageAmount: string;
    annualPremiumCommitment: string;
    monthlyPremiumEquivalent: string;
    upcomingRenewals: InsurancePolicyItem[];
    policies: InsurancePolicyItem[];
    paymentHistory: InsurancePaymentRecord[];
  };
  netWorth: {
    totalAssets: string;
    totalLiabilities: string;
    netWorth: string;
    assetBreakdown: Array<{ label: string; amount: string }>;
    liabilityBreakdown: Array<{ label: string; amount: string }>;
    trend: NetWorthPoint[];
  };
  insights: FinancialInsight[];
  exportTransactions: ExportTransactionRow[];
};

function formatPaise(value: bigint) {
  const negative = value < BigInt("0");
  const absolute = negative ? -value : value;

  return `${negative ? "-" : ""}${absolute / BigInt("100")}.${(
    absolute % BigInt("100")
  )
    .toString()
    .padStart(2, "0")}`;
}

function toPaise(value: string | number | null | undefined, label: string) {
  if (value === null || value === undefined) {
    return BigInt("0");
  }
  const str = String(value).trim();
  if (str.startsWith("-")) {
    const abs = moneyToPaise(str.slice(1));
    if (abs === null) {
      throw new Error(`Invalid monetary amount for ${label}: ${str}`);
    }
    return -abs;
  }
  const paise = moneyToPaise(str);
  if (paise === null) {
    throw new Error(`Invalid monetary amount for ${label}: ${str}`);
  }
  return paise;
}

function pctChange(current: bigint, previous: bigint): number | null {
  if (previous <= BigInt("0")) {
    return null;
  }
  return (Number(current - previous) / Number(previous)) * 100;
}

function monthEndIso(yearMonth: string) {
  const [year, month] = yearMonth.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${yearMonth}-${String(lastDay).padStart(2, "0")}`;
}

function annualizePremiumPaise(amountPaise: bigint, frequency: string): bigint {
  switch (frequency) {
    case "monthly":
      return amountPaise * BigInt("12");
    case "quarterly":
      return amountPaise * BigInt("4");
    case "half_yearly":
      return amountPaise * BigInt("2");
    case "yearly":
    default:
      return amountPaise;
  }
}

async function fetchAllRows<T>(
  queryPage: (
    from: number,
    to: number
  ) => PromiseLike<{ data: T[] | null; error: { code?: string; message?: string } | null }>,
  ignoreMissingTable = false
): Promise<T[]> {
  const rows: T[] = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await queryPage(offset, offset + PAGE_SIZE - 1);
    if (error) {
      if (
        ignoreMissingTable &&
        (error.code === "PGRST205" ||
          error.code === "42P01" ||
          (error.message?.includes("account_transfers") ?? false))
      ) {
        return [];
      }
      throw error;
    }
    const page = data ?? [];
    rows.push(...page);
    if (page.length < PAGE_SIZE) {
      break;
    }
  }
  return rows;
}

export async function getAnalyticsReport(
  period: ReportPeriod
): Promise<AnalyticsReport> {
  const [supabase, userAccounts] = await Promise.all([
    createClient(),
    getUserPaymentAccounts(),
  ]);

  type RawTx = {
    id: string;
    transaction_type: "income" | "expense";
    description: string;
    amount: string | number;
    transaction_date: string;
    payment_mode: string | null;
    category_id: string;
  };

  type RawTransfer = {
    id: string;
    from_mode: string;
    to_mode: string;
    amount: string | number;
    transfer_date: string;
  };

  type RawCategory = {
    id: string;
    name: string;
    category_type: "income" | "expense";
  };

  type RawLoan = {
    id: string;
    loan_type: string;
    lender_name: string;
    principal_amount: string | number;
    emi_amount: string | number;
    total_tenure_months: number;
    remaining_tenure_months: number | null;
    emi_due_day: number | null;
    start_date: string;
    status: string;
  };

  type RawLoanBalance = {
    id: string;
    outstanding_balance: string | number;
  };

  type RawLoanPayment = {
    id: string;
    loan_id: string;
    amount: string | number;
    principal_paid: string | number;
    interest_paid: string | number;
    payment_date: string;
    payment_mode: string | null;
    payment_status: string;
  };

  type RawLoanAdjustment = {
    id: string;
    loan_id: string;
    balance_delta: string | number;
    adjustment_date: string;
  };

  type RawSavingsAccount = {
    id: string;
    account_name: string;
    bank_name: string | null;
    account_type: string;
    opening_balance: string | number;
    status: string;
    created_at: string;
  };

  type RawSavingsBalance = {
    id: string;
    current_balance: string | number;
  };

  type RawSavingsTx = {
    id: string;
    account_id: string;
    transaction_type: "deposit" | "withdrawal" | "interest" | "adjustment";
    amount: string | number;
    transaction_date: string;
  };

  type RawChitty = {
    id: string;
    name: string;
    total_amount: string | number;
    monthly_installment: string | number;
    total_tenure_months: number;
    start_date: string;
    end_date: string;
    due_day: number;
    prize_amount: string | number | null;
    prize_received_date: string | null;
    status: string;
  };

  type RawChittyPayment = {
    id: string;
    chitty_id: string;
    amount: string | number;
    payment_date: string;
    payment_status: string;
  };

  type RawLendingPerson = {
    id: string;
    name: string;
  };

  type RawLendingRecord = {
    id: string;
    person_id: string;
    amount_lent: string | number;
    lent_date: string;
  };

  type RawLendingRepayment = {
    id: string;
    lending_record_id: string;
    amount_received: string | number;
    payment_date: string;
  };

  type RawInsurancePolicy = {
    id: string;
    policy_type: string;
    policy_name: string;
    company_name: string;
    coverage_amount: string | number | null;
    premium_amount: string | number;
    premium_frequency: string;
    paid_before_tracking: string | number;
    renewal_date: string | null;
    status: string;
  };

  type RawInsurancePayment = {
    id: string;
    policy_id: string;
    amount: string | number;
    payment_date: string;
    payment_mode: string | null;
  };

  const [
    transactions,
    transfers,
    categories,
    loans,
    loanBalances,
    loanPayments,
    loanAdjustments,
    savingsAccounts,
    savingsBalances,
    savingsTransactions,
    chitties,
    chittyPayments,
    lendingPeople,
    lendingRecords,
    lendingRepayments,
    insurancePolicies,
    insurancePayments,
  ] = await Promise.all([
    fetchAllRows<RawTx>((from, to) =>
      supabase
        .from("finance_transactions")
        .select(
          "id, transaction_type, description, amount, transaction_date, payment_mode, category_id"
        )
        .is("deleted_at", null)
        .order("transaction_date", { ascending: false })
        .range(from, to)
    ),
    fetchAllRows<RawTransfer>(
      (from, to) =>
        supabase
          .from("account_transfers")
          .select("id, from_mode, to_mode, amount, transfer_date")
          .is("deleted_at", null)
          .order("transfer_date", { ascending: false })
          .range(from, to),
      true
    ),
    fetchAllRows<RawCategory>((from, to) =>
      supabase
        .from("finance_categories")
        .select("id, name, category_type")
        .is("deleted_at", null)
        .range(from, to)
    ),
    fetchAllRows<RawLoan>((from, to) =>
      supabase
        .from("loans")
        .select(
          "id, loan_type, lender_name, principal_amount, emi_amount, total_tenure_months, remaining_tenure_months, emi_due_day, start_date, status"
        )
        .is("deleted_at", null)
        .order("created_at", { ascending: false })
        .range(from, to)
    ),
    fetchAllRows<RawLoanBalance>((from, to) =>
      supabase
        .from("loan_balances")
        .select("id, outstanding_balance")
        .range(from, to)
    ),
    fetchAllRows<RawLoanPayment>((from, to) =>
      supabase
        .from("loan_payments")
        .select(
          "id, loan_id, amount, principal_paid, interest_paid, payment_date, payment_mode, payment_status"
        )
        .is("deleted_at", null)
        .order("payment_date", { ascending: false })
        .range(from, to)
    ),
    fetchAllRows<RawLoanAdjustment>((from, to) =>
      supabase
        .from("loan_balance_adjustments")
        .select("id, loan_id, balance_delta, adjustment_date")
        .is("deleted_at", null)
        .range(from, to)
    ),
    fetchAllRows<RawSavingsAccount>((from, to) =>
      supabase
        .from("savings_accounts")
        .select(
          "id, account_name, bank_name, account_type, opening_balance, status, created_at"
        )
        .is("deleted_at", null)
        .order("account_name", { ascending: true })
        .range(from, to)
    ),
    fetchAllRows<RawSavingsBalance>((from, to) =>
      supabase
        .from("savings_account_balances")
        .select("id, current_balance")
        .range(from, to)
    ),
    fetchAllRows<RawSavingsTx>((from, to) =>
      supabase
        .from("savings_transactions")
        .select("id, account_id, transaction_type, amount, transaction_date")
        .is("deleted_at", null)
        .order("transaction_date", { ascending: true })
        .range(from, to)
    ),
    fetchAllRows<RawChitty>((from, to) =>
      supabase
        .from("chitties")
        .select(
          "id, name, total_amount, monthly_installment, total_tenure_months, start_date, end_date, due_day, prize_amount, prize_received_date, status"
        )
        .is("deleted_at", null)
        .order("start_date", { ascending: false })
        .range(from, to)
    ),
    fetchAllRows<RawChittyPayment>((from, to) =>
      supabase
        .from("chitty_payments")
        .select("id, chitty_id, amount, payment_date, payment_status")
        .is("deleted_at", null)
        .order("payment_date", { ascending: false })
        .range(from, to)
    ),
    fetchAllRows<RawLendingPerson>((from, to) =>
      supabase
        .from("lending_people")
        .select("id, name")
        .is("deleted_at", null)
        .range(from, to)
    ),
    fetchAllRows<RawLendingRecord>((from, to) =>
      supabase
        .from("lending_records")
        .select("id, person_id, amount_lent, lent_date")
        .is("deleted_at", null)
        .range(from, to)
    ),
    fetchAllRows<RawLendingRepayment>((from, to) =>
      supabase
        .from("lending_repayments")
        .select("id, lending_record_id, amount_received, payment_date")
        .is("deleted_at", null)
        .range(from, to)
    ),
    fetchAllRows<RawInsurancePolicy>((from, to) =>
      supabase
        .from("insurance_policies")
        .select(
          "id, policy_type, policy_name, company_name, coverage_amount, premium_amount, premium_frequency, paid_before_tracking, renewal_date, status"
        )
        .is("deleted_at", null)
        .order("policy_name", { ascending: true })
        .range(from, to)
    ),
    fetchAllRows<RawInsurancePayment>((from, to) =>
      supabase
        .from("insurance_payments")
        .select("id, policy_id, amount, payment_date, payment_mode")
        .is("deleted_at", null)
        .order("payment_date", { ascending: false })
        .range(from, to)
    ),
  ]);

  const categoryNameMap = new Map(categories.map((c) => [c.id, c.name]));

  // 1. Account balances (all-time up to endDateInclusive) & Period Income/Expense
  const accountTotals = new Map<string, bigint>(
    userAccounts.map((acc) => [acc.id, BigInt("0")])
  );

  let periodIncome = BigInt("0");
  let periodExpenses = BigInt("0");
  let prevIncome = BigInt("0");
  let prevExpenses = BigInt("0");

  const incomeByCategory = new Map<string, bigint>();
  const expenseByCategory = new Map<string, bigint>();
  const exportTransactions: ExportTransactionRow[] = [];

  for (const tx of transactions) {
    const amountPaise = toPaise(tx.amount, `transaction ${tx.id}`);
    const mode = tx.payment_mode?.toLowerCase().trim() ?? null;

    if (tx.transaction_date <= period.endDateInclusive && mode && accountTotals.has(mode)) {
      const signed = tx.transaction_type === "income" ? amountPaise : -amountPaise;
      accountTotals.set(mode, (accountTotals.get(mode) ?? BigInt("0")) + signed);
    }

    if (
      tx.transaction_date >= period.startDate &&
      tx.transaction_date <= period.endDateInclusive
    ) {
      const categoryName = categoryNameMap.get(tx.category_id) ?? "Other";
      if (tx.transaction_type === "income") {
        periodIncome += amountPaise;
        incomeByCategory.set(
          tx.category_id,
          (incomeByCategory.get(tx.category_id) ?? BigInt("0")) + amountPaise
        );
      } else {
        periodExpenses += amountPaise;
        expenseByCategory.set(
          tx.category_id,
          (expenseByCategory.get(tx.category_id) ?? BigInt("0")) + amountPaise
        );
      }
      exportTransactions.push({
        date: tx.transaction_date,
        type: tx.transaction_type === "income" ? "Income" : "Expense",
        category: categoryName,
        description: tx.description,
        mode: mode ? mode.toUpperCase() : "—",
        amount: formatPaise(amountPaise),
      });
    } else if (
      tx.transaction_date >= period.previousStartDate &&
      tx.transaction_date <= period.previousEndDateInclusive
    ) {
      if (tx.transaction_type === "income") {
        prevIncome += amountPaise;
      } else {
        prevExpenses += amountPaise;
      }
    }
  }

  for (const transfer of transfers) {
    if (transfer.transfer_date <= period.endDateInclusive) {
      const amountPaise = toPaise(transfer.amount, `transfer ${transfer.id}`);
      const fromMode = transfer.from_mode.toLowerCase().trim();
      const toMode = transfer.to_mode.toLowerCase().trim();
      if (accountTotals.has(fromMode)) {
        accountTotals.set(
          fromMode,
          (accountTotals.get(fromMode) ?? BigInt("0")) - amountPaise
        );
      }
      if (accountTotals.has(toMode)) {
        accountTotals.set(
          toMode,
          (accountTotals.get(toMode) ?? BigInt("0")) + amountPaise
        );
      }
    }
  }

  const periodNetSavings = periodIncome - periodExpenses;
  const periodSavingsRate =
    periodIncome > BigInt("0")
      ? (Number(periodNetSavings) / Number(periodIncome)) * 100
      : 0;

  const toSortedBreakdown = (map: Map<string, bigint>): CategoryBreakdownItem[] =>
    [...map.entries()]
      .map(([id, amount]) => ({
        id,
        name: categoryNameMap.get(id) ?? "Other",
        amount: formatPaise(amount),
      }))
      .sort((a, b) => {
        const diff = toPaise(b.amount, b.id) - toPaise(a.amount, a.id);
        return diff > BigInt("0") ? 1 : diff < BigInt("0") ? -1 : 0;
      });

  const incomeSources = toSortedBreakdown(incomeByCategory);
  const expenseCategories = toSortedBreakdown(expenseByCategory);

  // Monthly cash flow series (either months in selected period if >1 month, else trailing 6 months)
  const periodMonths = listMonthsBetween(period.startDate, period.endDateInclusive);
  const chartMonths =
    periodMonths.length >= 2
      ? periodMonths
      : getTrailingMonths(period.endDateInclusive, 6);

  const monthlySeries: MonthlyCashFlowPoint[] = chartMonths.map((ym) => {
    let mInc = BigInt("0");
    let mExp = BigInt("0");
    for (const tx of transactions) {
      if (tx.transaction_date.startsWith(ym)) {
        const amt = toPaise(tx.amount, `tx ${tx.id}`);
        if (tx.transaction_type === "income") {
          mInc += amt;
        } else {
          mExp += amt;
        }
      }
    }
    const net = mInc - mExp;
    const rate = mInc > BigInt("0") ? (Number(net) / Number(mInc)) * 100 : 0;
    return {
      month: ym,
      label: formatMonthLabel(ym),
      income: formatPaise(mInc),
      expenses: formatPaise(mExp),
      netSavings: formatPaise(net),
      savingsRate: Number(rate.toFixed(1)),
    };
  });

  const activeExpenseMonths = Math.max(1, periodMonths.length);
  const averageMonthlyExpense = formatPaise(
    periodExpenses / BigInt(activeExpenseMonths)
  );

  // 2. Loan & Debt Analytics
  const loanBalanceMap = new Map(
    loanBalances.map((b) => [b.id, toPaise(b.outstanding_balance, `loan balance ${b.id}`)])
  );
  const loanNameMap = new Map(loans.map((l) => [l.id, l.lender_name]));

  const principalPaidByLoan = new Map<string, bigint>();
  const interestPaidByLoan = new Map<string, bigint>();
  let totalPrincipalRepaid = BigInt("0");
  let totalInterestPaid = BigInt("0");

  for (const p of loanPayments) {
    if (p.payment_status !== "paid") continue;
    const pPaid = toPaise(p.principal_paid, `loan payment principal ${p.id}`);
    const iPaid = toPaise(p.interest_paid, `loan payment interest ${p.id}`);
    totalPrincipalRepaid += pPaid;
    totalInterestPaid += iPaid;
    principalPaidByLoan.set(
      p.loan_id,
      (principalPaidByLoan.get(p.loan_id) ?? BigInt("0")) + pPaid
    );
    interestPaidByLoan.set(
      p.loan_id,
      (interestPaidByLoan.get(p.loan_id) ?? BigInt("0")) + iPaid
    );
  }

  let totalBorrowed = BigInt("0");
  let outstandingPrincipal = BigInt("0");
  let totalMonthlyEmi = BigInt("0");
  let activeLoanCount = 0;
  let totalRemainingMonths = 0;
  let maxRemainingMonths = 0;

  const loanItems: LoanAnalyticsItem[] = loans.map((loan) => {
    const principal = toPaise(loan.principal_amount, `loan ${loan.id}`);
    const rawOutstanding = loanBalanceMap.get(loan.id) ?? BigInt("0");
    const outstanding = rawOutstanding > BigInt("0") ? rawOutstanding : BigInt("0");
    const isClosed = loan.status === "closed" || outstanding === BigInt("0");
    const emi = toPaise(loan.emi_amount, `loan emi ${loan.id}`);
    const remMonths = loan.remaining_tenure_months ?? 0;

    totalBorrowed += principal;
    outstandingPrincipal += outstanding;

    if (!isClosed) {
      activeLoanCount += 1;
      totalMonthlyEmi += emi;
      totalRemainingMonths += remMonths;
      if (remMonths > maxRemainingMonths) {
        maxRemainingMonths = remMonths;
      }
    }

    return {
      id: loan.id,
      lenderName: loan.lender_name,
      loanType: loan.loan_type,
      principalAmount: formatPaise(principal),
      outstandingBalance: formatPaise(outstanding),
      principalPaid: formatPaise(principalPaidByLoan.get(loan.id) ?? BigInt("0")),
      interestPaid: formatPaise(interestPaidByLoan.get(loan.id) ?? BigInt("0")),
      emiAmount: formatPaise(emi),
      remainingMonths: remMonths,
      totalMonths: loan.total_tenure_months,
      status: isClosed ? "Closed" : "Active",
    };
  });

  const averageRemainingTenure =
    activeLoanCount > 0
      ? Number((totalRemainingMonths / activeLoanCount).toFixed(1))
      : null;

  let estimatedDebtFreeDate: string | null = null;
  if (activeLoanCount > 0 && maxRemainingMonths > 0) {
    const now = new Date();
    const target = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + maxRemainingMonths, 1)
    );
    estimatedDebtFreeDate = new Intl.DateTimeFormat("en-IN", {
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    }).format(target);
  }

  const trendMonths = getTrailingMonths(period.endDateInclusive, 6);

  const debtReductionSeries: DebtReductionPoint[] = trendMonths.map((ym) => {
    const cutoff = monthEndIso(ym);
    let borrowedUpTo = BigInt("0");
    for (const loan of loans) {
      if (loan.start_date <= cutoff) {
        borrowedUpTo += toPaise(loan.principal_amount, `loan ${loan.id}`);
      }
    }
    let principalRepaidUpTo = BigInt("0");
    for (const p of loanPayments) {
      if (p.payment_status === "paid" && p.payment_date <= cutoff) {
        principalRepaidUpTo += toPaise(p.principal_paid, `lp ${p.id}`);
      }
    }
    let adjUpTo = BigInt("0");
    for (const adj of loanAdjustments) {
      if (adj.adjustment_date <= cutoff) {
        adjUpTo += toPaise(adj.balance_delta, `adj ${adj.id}`);
      }
    }
    const remaining = borrowedUpTo - principalRepaidUpTo + adjUpTo;
    return {
      month: ym,
      label: formatMonthLabel(ym),
      cumulativePrincipalPaid: formatPaise(principalRepaidUpTo),
      remainingPrincipal: formatPaise(remaining > BigInt("0") ? remaining : BigInt("0")),
    };
  });

  const periodLoanRepayments = loanPayments.filter(
    (p) =>
      p.payment_date >= period.startDate &&
      p.payment_date <= period.endDateInclusive
  );
  const repaymentHistorySource =
    periodLoanRepayments.length > 0 ? periodLoanRepayments : loanPayments.slice(0, 15);
  const repaymentHistory: LoanRepaymentRecord[] = repaymentHistorySource.map((p) => ({
    id: p.id,
    loanId: p.loan_id,
    lenderName: loanNameMap.get(p.loan_id) ?? "Loan",
    paymentDate: p.payment_date,
    amount: formatPaise(toPaise(p.amount, `lp ${p.id}`)),
    principalPaid: formatPaise(toPaise(p.principal_paid, `lp ${p.id}`)),
    interestPaid: formatPaise(toPaise(p.interest_paid, `lp ${p.id}`)),
    paymentMode: p.payment_mode,
    status: p.payment_status,
  }));

  // 3. Savings & Chitty Analytics
  const savingsBalanceMap = new Map(
    savingsBalances.map((b) => [b.id, toPaise(b.current_balance, `savings bal ${b.id}`)])
  );

  let totalSavingsBalance = BigInt("0");
  const accountWiseSavings: SavingsAccountItem[] = savingsAccounts.map((acc) => {
    const bal = savingsBalanceMap.get(acc.id) ?? BigInt("0");
    totalSavingsBalance += bal;
    return {
      id: acc.id,
      accountName: acc.account_name,
      bankName: acc.bank_name,
      accountType: acc.account_type,
      currentBalance: formatPaise(bal),
      status: acc.status,
    };
  });

  let totalDepositsPeriod = BigInt("0");
  let totalWithdrawalsPeriod = BigInt("0");
  for (const stx of savingsTransactions) {
    if (
      stx.transaction_date >= period.startDate &&
      stx.transaction_date <= period.endDateInclusive
    ) {
      const amt = toPaise(stx.amount, `stx ${stx.id}`);
      if (stx.transaction_type === "deposit") {
        totalDepositsPeriod += amt;
      } else if (stx.transaction_type === "withdrawal") {
        totalWithdrawalsPeriod += amt;
      }
    }
  }

  const savingsGrowthSeries: SavingsGrowthPoint[] = trendMonths.map((ym) => {
    const cutoff = monthEndIso(ym);
    let bal = BigInt("0");
    for (const acc of savingsAccounts) {
      if (acc.created_at.slice(0, 10) <= cutoff || true) {
        bal += toPaise(acc.opening_balance, `acc opening ${acc.id}`);
      }
    }
    for (const stx of savingsTransactions) {
      if (stx.transaction_date <= cutoff) {
        const amt = toPaise(stx.amount, `stx ${stx.id}`);
        if (stx.transaction_type === "withdrawal") {
          bal -= amt;
        } else {
          bal += amt;
        }
      }
    }
    return {
      month: ym,
      label: formatMonthLabel(ym),
      balance: formatPaise(bal > BigInt("0") ? bal : BigInt("0")),
    };
  });

  const chittyPaidTotalMap = new Map<string, bigint>();
  let chittyContributionsPeriod = BigInt("0");
  let chittyContributionsTotal = BigInt("0");
  for (const cp of chittyPayments) {
    if (cp.payment_status !== "paid") continue;
    const amt = toPaise(cp.amount, `chitty payment ${cp.id}`);
    chittyContributionsTotal += amt;
    chittyPaidTotalMap.set(
      cp.chitty_id,
      (chittyPaidTotalMap.get(cp.chitty_id) ?? BigInt("0")) + amt
    );
    if (
      cp.payment_date >= period.startDate &&
      cp.payment_date <= period.endDateInclusive
    ) {
      chittyContributionsPeriod += amt;
    }
  }

  let chittyPrizeReceived = BigInt("0");
  let remainingChittyCommitment = BigInt("0");
  let activeChittyCount = 0;
  let unprizedActiveChittyPaid = BigInt("0");

  const chittyList: ChittyAnalyticsItem[] = chitties.map((chitty) => {
    const totalAmt = toPaise(chitty.total_amount, `chitty ${chitty.id}`);
    const installment = toPaise(chitty.monthly_installment, `chitty inst ${chitty.id}`);
    const paid = chittyPaidTotalMap.get(chitty.id) ?? BigInt("0");
    const totalExpected = installment * BigInt(chitty.total_tenure_months);
    const remaining =
      chitty.status === "active" && totalExpected > paid
        ? totalExpected - paid
        : BigInt("0");

    if (chitty.status === "active") {
      activeChittyCount += 1;
      remainingChittyCommitment += remaining;
      if (chitty.prize_amount === null) {
        unprizedActiveChittyPaid += paid;
      }
    }
    if (chitty.prize_amount !== null) {
      chittyPrizeReceived += toPaise(chitty.prize_amount, `chitty prize ${chitty.id}`);
    }

    return {
      id: chitty.id,
      name: chitty.name,
      totalAmount: formatPaise(totalAmt),
      monthlyInstallment: formatPaise(installment),
      paidAmount: formatPaise(paid),
      remainingCommitment: formatPaise(remaining),
      prizeAmount:
        chitty.prize_amount !== null
          ? formatPaise(toPaise(chitty.prize_amount, `chitty prize ${chitty.id}`))
          : null,
      dueDay: chitty.due_day,
      status: chitty.status,
    };
  });

  // 4. Money Lent & Receivables
  const personNameMap = new Map(lendingPeople.map((p) => [p.id, p.name]));
  const receivedByRecord = new Map<string, bigint>();
  for (const rep of lendingRepayments) {
    const amt = toPaise(rep.amount_received, `repayment ${rep.id}`);
    receivedByRecord.set(
      rep.lending_record_id,
      (receivedByRecord.get(rep.lending_record_id) ?? BigInt("0")) + amt
    );
  }

  let totalLent = BigInt("0");
  let totalReceived = BigInt("0");
  let pendingAccountsCount = 0;
  let fullyRepaidCount = 0;
  const personTotals = new Map<
    string,
    { lent: bigint; received: bigint; outstanding: bigint }
  >();

  for (const rec of lendingRecords) {
    const lent = toPaise(rec.amount_lent, `lending ${rec.id}`);
    const received = receivedByRecord.get(rec.id) ?? BigInt("0");
    const outstanding = lent > received ? lent - received : BigInt("0");

    totalLent += lent;
    totalReceived += received;
    if (outstanding > BigInt("0")) {
      pendingAccountsCount += 1;
    } else {
      fullyRepaidCount += 1;
    }

    const existing = personTotals.get(rec.person_id) ?? {
      lent: BigInt("0"),
      received: BigInt("0"),
      outstanding: BigInt("0"),
    };
    personTotals.set(rec.person_id, {
      lent: existing.lent + lent,
      received: existing.received + received,
      outstanding: existing.outstanding + outstanding,
    });
  }

  const outstandingReceivables =
    totalLent > totalReceived ? totalLent - totalReceived : BigInt("0");

  const personWise: PersonReceivableItem[] = [...personTotals.entries()]
    .map(([personId, stats]) => ({
      personId,
      personName: personNameMap.get(personId) ?? "Unknown",
      totalLent: formatPaise(stats.lent),
      totalReceived: formatPaise(stats.received),
      outstanding: formatPaise(stats.outstanding),
    }))
    .sort((a, b) => {
      const diff =
        toPaise(b.outstanding, b.personId) - toPaise(a.outstanding, a.personId);
      return diff > BigInt("0") ? 1 : diff < BigInt("0") ? -1 : 0;
    });

  // 5. Insurance Analytics
  const insPaidByPolicy = new Map<string, bigint>();
  const policyNameMap = new Map(insurancePolicies.map((p) => [p.id, p.policy_name]));
  for (const ip of insurancePayments) {
    const amt = toPaise(ip.amount, `ins pay ${ip.id}`);
    insPaidByPolicy.set(
      ip.policy_id,
      (insPaidByPolicy.get(ip.policy_id) ?? BigInt("0")) + amt
    );
  }

  let activePoliciesCount = 0;
  let totalCoverageAmount = BigInt("0");
  let annualPremiumCommitment = BigInt("0");

  const policyItems: InsurancePolicyItem[] = insurancePolicies.map((pol) => {
    const cov =
      pol.coverage_amount !== null
        ? toPaise(pol.coverage_amount, `cov ${pol.id}`)
        : null;
    const prem = toPaise(pol.premium_amount, `prem ${pol.id}`);
    const annualEq = annualizePremiumPaise(prem, pol.premium_frequency);
    const paid =
      toPaise(pol.paid_before_tracking, `paid before ${pol.id}`) +
      (insPaidByPolicy.get(pol.id) ?? BigInt("0"));

    if (pol.status === "active") {
      activePoliciesCount += 1;
      if (cov !== null) {
        totalCoverageAmount += cov;
      }
      annualPremiumCommitment += annualEq;
    }

    return {
      id: pol.id,
      policyName: pol.policy_name,
      companyName: pol.company_name,
      policyType: pol.policy_type,
      coverageAmount: cov !== null ? formatPaise(cov) : null,
      premiumAmount: formatPaise(prem),
      premiumFrequency: pol.premium_frequency,
      annualEquivalent: formatPaise(annualEq),
      paidAmount: formatPaise(paid),
      renewalDate: pol.renewal_date,
      status: pol.status,
    };
  });

  const monthlyPremiumEquivalent = annualPremiumCommitment / BigInt("12");
  const upcomingRenewals = policyItems
    .filter((p) => p.status === "active" && p.renewalDate !== null)
    .sort((a, b) => (a.renewalDate! < b.renewalDate! ? -1 : 1))
    .slice(0, 5);

  const periodInsPayments = insurancePayments.filter(
    (ip) =>
      ip.payment_date >= period.startDate &&
      ip.payment_date <= period.endDateInclusive
  );
  const insHistorySource =
    periodInsPayments.length > 0 ? periodInsPayments : insurancePayments.slice(0, 15);
  const insurancePaymentHistory: InsurancePaymentRecord[] = insHistorySource.map(
    (ip) => ({
      id: ip.id,
      policyId: ip.policy_id,
      policyName: policyNameMap.get(ip.policy_id) ?? "Policy",
      paymentDate: ip.payment_date,
      amount: formatPaise(toPaise(ip.amount, `ins pay ${ip.id}`)),
      paymentMode: ip.payment_mode,
    })
  );

  // 6. Net Worth Analysis
  let liquidAccountsTotal = BigInt("0");
  for (const val of accountTotals.values()) {
    liquidAccountsTotal += val;
  }

  const totalAssets =
    liquidAccountsTotal +
    totalSavingsBalance +
    outstandingReceivables +
    unprizedActiveChittyPaid;
  const totalLiabilities = outstandingPrincipal;
  const netWorth = totalAssets - totalLiabilities;

  const netWorthTrend: NetWorthPoint[] = trendMonths.map((ym) => {
    const cutoff = monthEndIso(ym);

    // Liquid cash/bank up to cutoff
    let liquid = BigInt("0");
    const accountIdSet = new Set(userAccounts.map((a) => a.id));
    for (const tx of transactions) {
      if (tx.transaction_date <= cutoff) {
        const mode = tx.payment_mode?.toLowerCase().trim() ?? "";
        if (accountIdSet.has(mode)) {
          const amt = toPaise(tx.amount, `tx ${tx.id}`);
          liquid += tx.transaction_type === "income" ? amt : -amt;
        }
      }
    }

    // Savings up to cutoff
    let savings = BigInt("0");
    for (const acc of savingsAccounts) {
      savings += toPaise(acc.opening_balance, `acc ${acc.id}`);
    }
    for (const stx of savingsTransactions) {
      if (stx.transaction_date <= cutoff) {
        const amt = toPaise(stx.amount, `stx ${stx.id}`);
        savings += stx.transaction_type === "withdrawal" ? -amt : amt;
      }
    }

    // Receivables up to cutoff
    let lentUpTo = BigInt("0");
    for (const rec of lendingRecords) {
      if (rec.lent_date <= cutoff) {
        lentUpTo += toPaise(rec.amount_lent, `lr ${rec.id}`);
      }
    }
    let repUpTo = BigInt("0");
    for (const rep of lendingRepayments) {
      if (rep.payment_date <= cutoff) {
        repUpTo += toPaise(rep.amount_received, `lrep ${rep.id}`);
      }
    }
    const recNet = lentUpTo > repUpTo ? lentUpTo - repUpTo : BigInt("0");

    // Liabilities up to cutoff
    let borrowedUpTo = BigInt("0");
    for (const loan of loans) {
      if (loan.start_date <= cutoff) {
        borrowedUpTo += toPaise(loan.principal_amount, `loan ${loan.id}`);
      }
    }
    let prinPaidUpTo = BigInt("0");
    for (const lp of loanPayments) {
      if (lp.payment_status === "paid" && lp.payment_date <= cutoff) {
        prinPaidUpTo += toPaise(lp.principal_paid, `lp ${lp.id}`);
      }
    }
    let adjUpTo = BigInt("0");
    for (const adj of loanAdjustments) {
      if (adj.adjustment_date <= cutoff) {
        adjUpTo += toPaise(adj.balance_delta, `adj ${adj.id}`);
      }
    }
    const rawLiab = borrowedUpTo - prinPaidUpTo + adjUpTo;
    const liab = rawLiab > BigInt("0") ? rawLiab : BigInt("0");

    const assets = liquid + savings + recNet + unprizedActiveChittyPaid;
    return {
      month: ym,
      label: formatMonthLabel(ym),
      assets: formatPaise(assets),
      liabilities: formatPaise(liab),
      netWorth: formatPaise(assets - liab),
    };
  });

  // 7. Smart Financial Insights (100% derived from actual DB records)
  const insights: FinancialInsight[] = [];
  const expenseChangePct = pctChange(periodExpenses, prevExpenses);
  const incomeChangePct = pctChange(periodIncome, prevIncome);

  if (expenseChangePct !== null) {
    const absChange = Math.abs(expenseChangePct).toFixed(1);
    insights.push({
      id: "expense-change",
      tone: expenseChangePct <= 0 ? "positive" : "warning",
      title:
        expenseChangePct <= 0
          ? `Expenses down ${absChange}% vs ${period.previousLabel}`
          : `Expenses up ${absChange}% vs ${period.previousLabel}`,
      detail: `Recorded expenses were ₹${formatPaise(periodExpenses)} compared to ₹${formatPaise(prevExpenses)} in ${period.previousLabel}.`,
    });
  }

  if (periodIncome > BigInt("0")) {
    insights.push({
      id: "savings-rate",
      tone:
        periodSavingsRate >= 20
          ? "positive"
          : periodSavingsRate >= 0
            ? "info"
            : "warning",
      title: `Savings rate is ${periodSavingsRate.toFixed(1)}%`,
      detail:
        periodNetSavings >= BigInt("0")
          ? `You retained ₹${formatPaise(periodNetSavings)} of your ₹${formatPaise(periodIncome)} income in ${period.label}.`
          : `Spending exceeded income by ₹${formatPaise(-periodNetSavings)} in ${period.label}.`,
    });
  }

  if (expenseCategories.length > 0 && periodExpenses > BigInt("0")) {
    const top = expenseCategories[0];
    const topShare = (
      (Number(toPaise(top.amount, top.id)) / Number(periodExpenses)) *
      100
    ).toFixed(0);
    insights.push({
      id: "top-category",
      tone: "info",
      title: `Highest spending: ${top.name} (${topShare}%)`,
      detail: `₹${top.amount} spent on ${top.name} during ${period.label}.`,
    });
  }

  if (totalBorrowed > BigInt("0")) {
    const debtProgressPct = (
      (Number(totalPrincipalRepaid) / Number(totalBorrowed)) *
      100
    ).toFixed(1);
    insights.push({
      id: "debt-progress",
      tone: "positive",
      title: `${debtProgressPct}% of loan principal repaid`,
      detail: `₹${formatPaise(totalPrincipalRepaid)} principal repaid out of ₹${formatPaise(totalBorrowed)} borrowed across ${loans.length} loan(s).`,
    });
  }

  if (upcomingRenewals.length > 0) {
    const nextRenewal = upcomingRenewals[0];
    insights.push({
      id: "upcoming-renewal",
      tone: "warning",
      title: `Next policy renewal: ${nextRenewal.policyName}`,
      detail: `Due on ${nextRenewal.renewalDate} (₹${nextRenewal.premiumAmount}, ${nextRenewal.premiumFrequency.replace("_", " ")}).`,
    });
  }

  return {
    period,
    summary: {
      totalIncome: formatPaise(periodIncome),
      totalExpenses: formatPaise(periodExpenses),
      netSavings: formatPaise(periodNetSavings),
      savingsRate: Number(periodSavingsRate.toFixed(1)),
      totalDebt: formatPaise(totalBorrowed),
      outstandingDebt: formatPaise(outstandingPrincipal),
      totalReceivables: formatPaise(outstandingReceivables),
      netWorth: formatPaise(netWorth),
    },
    accountBalances: userAccounts.map((acc) => ({
      mode: acc.id,
      label: acc.label,
      balance: formatPaise(accountTotals.get(acc.id) ?? BigInt("0")),
    })),
    incomeAndExpense: {
      monthlySeries,
      incomeSources,
      expenseCategories,
      averageMonthlyExpense,
      comparison: {
        previousLabel: period.previousLabel,
        previousIncome: formatPaise(prevIncome),
        previousExpenses: formatPaise(prevExpenses),
        incomeChangePct:
          incomeChangePct !== null ? Number(incomeChangePct.toFixed(1)) : null,
        expenseChangePct:
          expenseChangePct !== null ? Number(expenseChangePct.toFixed(1)) : null,
      },
    },
    loans: {
      totalBorrowed: formatPaise(totalBorrowed),
      totalPrincipalRepaid: formatPaise(totalPrincipalRepaid),
      outstandingPrincipal: formatPaise(outstandingPrincipal),
      totalInterestPaid: formatPaise(totalInterestPaid),
      totalMonthlyEmi: formatPaise(totalMonthlyEmi),
      activeLoanCount,
      averageRemainingTenure,
      estimatedDebtFreeDate,
      items: loanItems,
      debtReductionSeries,
      repaymentHistory,
    },
    savingsAndChitty: {
      totalSavingsBalance: formatPaise(totalSavingsBalance),
      totalDepositsPeriod: formatPaise(totalDepositsPeriod),
      totalWithdrawalsPeriod: formatPaise(totalWithdrawalsPeriod),
      savingsGrowthSeries,
      accounts: accountWiseSavings,
      chittyContributionsPeriod: formatPaise(chittyContributionsPeriod),
      chittyContributionsTotal: formatPaise(chittyContributionsTotal),
      chittyPrizeReceived: formatPaise(chittyPrizeReceived),
      remainingChittyCommitment: formatPaise(remainingChittyCommitment),
      activeChittyCount,
      chitties: chittyList,
    },
    lending: {
      totalLent: formatPaise(totalLent),
      totalReceived: formatPaise(totalReceived),
      outstandingReceivables: formatPaise(outstandingReceivables),
      peopleCount: lendingPeople.length,
      pendingAccountsCount,
      fullyRepaidCount,
      personWise,
    },
    insurance: {
      activePoliciesCount,
      totalCoverageAmount: formatPaise(totalCoverageAmount),
      annualPremiumCommitment: formatPaise(annualPremiumCommitment),
      monthlyPremiumEquivalent: formatPaise(monthlyPremiumEquivalent),
      upcomingRenewals,
      policies: policyItems,
      paymentHistory: insurancePaymentHistory,
    },
    netWorth: {
      totalAssets: formatPaise(totalAssets),
      totalLiabilities: formatPaise(totalLiabilities),
      netWorth: formatPaise(netWorth),
      assetBreakdown: [
        { label: "Liquid Cash & Bank Accounts", amount: formatPaise(liquidAccountsTotal) },
        { label: "Savings Accounts", amount: formatPaise(totalSavingsBalance) },
        { label: "Money Lent Receivables", amount: formatPaise(outstandingReceivables) },
        { label: "Unprized Chitty Contributions", amount: formatPaise(unprizedActiveChittyPaid) },
      ],
      liabilityBreakdown: [
        { label: "Outstanding Loan Principal", amount: formatPaise(outstandingPrincipal) },
      ],
      trend: netWorthTrend,
    },
    insights,
    exportTransactions,
  };
}
