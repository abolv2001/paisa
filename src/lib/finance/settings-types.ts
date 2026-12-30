import {
  DEFAULT_PAYMENT_ACCOUNTS,
  type PaymentAccountOption,
} from "@/lib/finance/accounts";

export type DashboardCardId =
  | "total_outstanding_debt"
  | "monthly_emi"
  | "total_savings"
  | "total_receivables"
  | "total_insurance_premium"
  | "total_income"
  | "total_expenses"
  | "net_worth"
  | "upcoming_payments"
  | "overdue_payments";

export type DashboardChartId =
  | "income_vs_expenses"
  | "expense_category_breakdown"
  | "debt_reduction_progress"
  | "savings_growth"
  | "net_worth_trend"
  | "category_financial_breakdown";

export type DashboardSectionId =
  | "summary_cards"
  | "charts"
  | "quick_actions"
  | "recent_activity";

export type ReportSectionId =
  | "summary_cards"
  | "account_balances"
  | "smart_insights"
  | "income_expense"
  | "net_worth"
  | "loans"
  | "savings_chitty"
  | "lending"
  | "insurance"
  | "upcoming_payments";

export type ReportCustomization = {
  sections: Array<{ id: ReportSectionId; label: string; visible: boolean }>;
};

export type DashboardCustomization = {
  cards: Array<{ id: DashboardCardId; label: string; visible: boolean }>;
  charts: Array<{ id: DashboardChartId; label: string; visible: boolean }>;
  sections: Array<{ id: DashboardSectionId; label: string; visible: boolean }>;
};

export type UserPreferences = {
  layoutDensity: "comfortable" | "compact";
  indianNumberFormat: boolean;
  dateFormat: "DD MMM YYYY" | "DD/MM/YYYY" | "YYYY-MM-DD";
  language: "en";
  defaultReportsPeriod: "monthly" | "quarterly" | "yearly";
  defaultDashboardPeriod: "monthly" | "quarterly" | "yearly";
  defaultPaymentMode: "cash" | "upi" | "bank_transfer";
  paymentAccounts: PaymentAccountOption[];
  notifications: {
    emiReminders: boolean;
    insuranceReminders: boolean;
    threeDaysBefore: boolean;
    oneDayBefore: boolean;
    dueDate: boolean;
    overdue: boolean;
  };
  dashboard: DashboardCustomization;
  reports: ReportCustomization;
};

export const DEFAULT_DASHBOARD_CUSTOMIZATION: DashboardCustomization = {
  cards: [
    { id: "total_outstanding_debt", label: "Total Outstanding Debt", visible: true },
    { id: "monthly_emi", label: "Monthly EMI", visible: true },
    { id: "total_savings", label: "Total Savings", visible: true },
    { id: "total_receivables", label: "Total Receivables", visible: true },
    { id: "total_insurance_premium", label: "Total Insurance Premium", visible: true },
    { id: "total_income", label: "Total Income", visible: true },
    { id: "total_expenses", label: "Total Expenses", visible: true },
    { id: "net_worth", label: "Net Worth", visible: true },
    { id: "upcoming_payments", label: "Upcoming Payments", visible: true },
    { id: "overdue_payments", label: "Overdue Payments", visible: true },
  ],
  charts: [
    { id: "income_vs_expenses", label: "Income vs Expenses", visible: true },
    { id: "expense_category_breakdown", label: "Expense Category Breakdown", visible: true },
    { id: "debt_reduction_progress", label: "Debt Reduction Progress", visible: true },
    { id: "savings_growth", label: "Savings Growth", visible: true },
    { id: "net_worth_trend", label: "Net Worth Trend", visible: true },
    { id: "category_financial_breakdown", label: "Category-wise Financial Breakdown", visible: true },
  ],
  sections: [
    { id: "summary_cards", label: "Summary Cards", visible: true },
    { id: "charts", label: "Analytics Charts", visible: true },
    { id: "quick_actions", label: "Quick Actions", visible: true },
    { id: "recent_activity", label: "Recent Activity", visible: true },
  ],
};

export const DEFAULT_REPORT_CUSTOMIZATION: ReportCustomization = {
  sections: [
    { id: "summary_cards", label: "Financial Summary Cards", visible: true },
    { id: "account_balances", label: "Liquid Account Balances", visible: true },
    { id: "smart_insights", label: "Smart Financial Insights", visible: true },
    { id: "upcoming_payments", label: "Upcoming Monthly Payments", visible: true },
    { id: "income_expense", label: "Income & Expense Analytics", visible: true },
    { id: "net_worth", label: "Net Worth Analysis", visible: true },
    { id: "loans", label: "Loan & Debt Analytics", visible: true },
    { id: "savings_chitty", label: "Savings & Chitty Analytics", visible: true },
    { id: "lending", label: "Money Lent & Receivables", visible: true },
    { id: "insurance", label: "Insurance Analytics", visible: true },
  ],
};

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  layoutDensity: "comfortable",
  indianNumberFormat: true,
  dateFormat: "DD MMM YYYY",
  language: "en",
  defaultReportsPeriod: "monthly",
  defaultDashboardPeriod: "monthly",
  defaultPaymentMode: "upi",
  paymentAccounts: DEFAULT_PAYMENT_ACCOUNTS,
  notifications: {
    emiReminders: true,
    insuranceReminders: true,
    threeDaysBefore: true,
    oneDayBefore: true,
    dueDate: true,
    overdue: true,
  },
  dashboard: DEFAULT_DASHBOARD_CUSTOMIZATION,
  reports: DEFAULT_REPORT_CUSTOMIZATION,
};

export function mergeUserPreferences(
  raw: Partial<UserPreferences> | null | undefined
): UserPreferences {
  if (!raw || typeof raw !== "object") {
    return DEFAULT_USER_PREFERENCES;
  }

  const mergeList = <T extends { id: string; label: string; visible: boolean }>(
    defaults: T[],
    saved?: T[]
  ): T[] => {
    if (!Array.isArray(saved) || saved.length === 0) {
      return defaults;
    }
    const defaultMap = new Map(defaults.map((item) => [item.id, item]));
    const result: T[] = [];
    const seen = new Set<string>();
    for (const item of saved) {
      const def = defaultMap.get(item.id);
      if (def && !seen.has(item.id)) {
        result.push({ ...def, visible: Boolean(item.visible) });
        seen.add(item.id);
      }
    }
    for (const def of defaults) {
      if (!seen.has(def.id)) {
        result.push(def);
      }
    }
    return result;
  };

  return {
    layoutDensity:
      raw.layoutDensity === "compact" ? "compact" : "comfortable",
    indianNumberFormat:
      typeof raw.indianNumberFormat === "boolean" ? raw.indianNumberFormat : true,
    dateFormat:
      raw.dateFormat === "DD/MM/YYYY" || raw.dateFormat === "YYYY-MM-DD"
        ? raw.dateFormat
        : "DD MMM YYYY",
    language: "en",
    defaultReportsPeriod:
      raw.defaultReportsPeriod === "quarterly" || raw.defaultReportsPeriod === "yearly"
        ? raw.defaultReportsPeriod
        : "monthly",
    defaultDashboardPeriod:
      raw.defaultDashboardPeriod === "quarterly" || raw.defaultDashboardPeriod === "yearly"
        ? raw.defaultDashboardPeriod
        : "monthly",
    defaultPaymentMode:
      raw.defaultPaymentMode === "cash" || raw.defaultPaymentMode === "bank_transfer"
        ? raw.defaultPaymentMode
        : "upi",
    paymentAccounts:
      Array.isArray(raw.paymentAccounts) && raw.paymentAccounts.length > 0
        ? raw.paymentAccounts
            .filter(
              (a): a is PaymentAccountOption =>
                typeof a?.id === "string" &&
                a.id.trim().length > 0 &&
                typeof a?.label === "string" &&
                a.label.trim().length > 0
            )
            .map((a) => ({ id: a.id.trim().toLowerCase(), label: a.label.trim() }))
        : DEFAULT_PAYMENT_ACCOUNTS,
    notifications: {
      emiReminders: raw.notifications?.emiReminders ?? true,
      insuranceReminders: raw.notifications?.insuranceReminders ?? true,
      threeDaysBefore: raw.notifications?.threeDaysBefore ?? true,
      oneDayBefore: raw.notifications?.oneDayBefore ?? true,
      dueDate: raw.notifications?.dueDate ?? true,
      overdue: raw.notifications?.overdue ?? true,
    },
    dashboard: {
      cards: mergeList(
        DEFAULT_DASHBOARD_CUSTOMIZATION.cards,
        raw.dashboard?.cards
      ),
      charts: mergeList(
        DEFAULT_DASHBOARD_CUSTOMIZATION.charts,
        raw.dashboard?.charts
      ),
      sections: mergeList(
        DEFAULT_DASHBOARD_CUSTOMIZATION.sections,
        raw.dashboard?.sections
      ),
    },
    reports: {
      sections: mergeList(
        DEFAULT_REPORT_CUSTOMIZATION.sections,
        raw.reports?.sections
      ),
    },
  };
}

export type CategoryItem = {
  id: string;
  name: string;
  categoryType: "income" | "expense";
  isDisabled: boolean;
  usageCount: number;
};

export type TrashedRecordItem = {
  id: string;
  table:
    | "finance_transactions"
    | "loans"
    | "savings_accounts"
    | "chitties"
    | "lending_records"
    | "insurance_policies";
  moduleLabel: string;
  title: string;
  subtitle: string;
  deletedAt: string;
};

export type SettingsPageData = {
  user: {
    id: string;
    email: string;
    createdAt: string;
    lastSignInAt: string | null;
  };
  profile: {
    fullName: string;
    phone: string;
    avatarUrl: string | null;
    theme: "light" | "dark" | "system";
  };
  preferences: UserPreferences;
  categories: CategoryItem[];
  loanTypes: string[];
  savingsTypes: string[];
  trashedRecords: TrashedRecordItem[];
  dashboardPreviewStats: {
    totalIncome: string;
    totalExpenses: string;
    outstandingDebt: string;
    monthlyEmi: string;
    totalSavings: string;
    totalReceivables: string;
    netWorth: string;
  };
  syncInfo: {
    status: "synced";
    checkedAt: string;
  };
};
