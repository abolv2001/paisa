import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { PaymentAccountOption } from "@/lib/finance/accounts";
import { getUserPaymentAccounts } from "@/lib/finance/accounts-server";
import { moneyToPaise } from "@/lib/finance/money";

const LEDGER_PAGE_SIZE = 1000;

export type FinanceTransaction = {
  id: string;
  transaction_type: "income" | "expense";
  description: string;
  amount: string | number;
  transaction_date: string;
  category_id: string;
  category_name: string;
};

export type RecentActivity = Pick<
  FinanceTransaction,
  "id" | "description" | "amount" | "transaction_date"
> & {
  transaction_type: "income" | "expense" | "savings_deposit" | "money_lent";
  category_name: string | null;
};

export type EditableFinanceTransaction = FinanceTransaction & {
  payment_mode: string | null;
  notes: string | null;
};

export type EditableAccountTransfer = {
  id: string;
  from_mode: string;
  to_mode: string;
  amount: string | number;
  transfer_date: string;
  description: string;
  notes: string | null;
};

export type TransactionLedgerEntry = {
  id: string;
  flow: "credit" | "debit" | "transfer";
  date: string;
  category: string;
  description: string;
  amount: string;
  mode: string | null;
  fromMode: string | null;
  toMode: string | null;
  notes: string | null;
  editHref: string;
};

export type AccountBalanceItem = {
  mode: string;
  label: string;
  balance: string;
};

export type TransactionLedgerData = {
  totalIncome: string;
  totalExpenses: string;
  netBalance: string;
  accounts: PaymentAccountOption[];
  accountBalances: AccountBalanceItem[];
  categories: string[];
  entries: TransactionLedgerEntry[];
};

function formatSignedPaise(value: bigint) {
  const negative = value < BigInt("0");
  const absolute = negative ? -value : value;

  return `${negative ? "-" : ""}${absolute / BigInt("100")}.${(
    absolute % BigInt("100")
  )
    .toString()
    .padStart(2, "0")}`;
}

function isMissingTransfersTableError(error: { code?: string; message?: string } | null) {
  if (!error) {
    return false;
  }
  return (
    error.code === "PGRST205" ||
    error.code === "42P01" ||
    (error.message?.includes("account_transfers") ?? false)
  );
}

export async function getAccountTransfer(transferId: string) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    throw authError;
  }
  if (!user) {
    return null;
  }

  const { data: transfer, error } = await supabase
    .from("account_transfers")
    .select("id, from_mode, to_mode, amount, transfer_date, description, notes")
    .eq("id", transferId)
    .eq("user_id", user.id)
    .is("deleted_at", null)
    .maybeSingle();

  if (error) {
    if (isMissingTransfersTableError(error)) {
      return null;
    }
    throw error;
  }
  if (!transfer) {
    return null;
  }

  return transfer satisfies EditableAccountTransfer;
}

export async function getTransactionLedgerData(): Promise<TransactionLedgerData> {
  const [supabase, accounts] = await Promise.all([
    createClient(),
    getUserPaymentAccounts(),
  ]);

  type RawTransactionRow = {
    id: string;
    transaction_type: "income" | "expense";
    description: string;
    amount: string | number;
    transaction_date: string;
    category_id: string;
    payment_mode: string | null;
    notes: string | null;
    created_at: string;
  };

  type RawTransferRow = {
    id: string;
    from_mode: string;
    to_mode: string;
    amount: string | number;
    transfer_date: string;
    description: string;
    notes: string | null;
    created_at: string;
  };

  const transactionRows: RawTransactionRow[] = [];
  for (let offset = 0; ; offset += LEDGER_PAGE_SIZE) {
    const { data, error } = await supabase
      .from("finance_transactions")
      .select(
        "id, transaction_type, description, amount, transaction_date, category_id, payment_mode, notes, created_at"
      )
      .is("deleted_at", null)
      .order("transaction_date", { ascending: false })
      .order("created_at", { ascending: false })
      .range(offset, offset + LEDGER_PAGE_SIZE - 1);

    if (error) {
      throw error;
    }

    const page = (data ?? []) as RawTransactionRow[];
    transactionRows.push(...page);
    if (page.length < LEDGER_PAGE_SIZE) {
      break;
    }
  }

  const transferRows: RawTransferRow[] = [];
  for (let offset = 0; ; offset += LEDGER_PAGE_SIZE) {
    const { data, error } = await supabase
      .from("account_transfers")
      .select(
        "id, from_mode, to_mode, amount, transfer_date, description, notes, created_at"
      )
      .is("deleted_at", null)
      .order("transfer_date", { ascending: false })
      .order("created_at", { ascending: false })
      .range(offset, offset + LEDGER_PAGE_SIZE - 1);

    if (error) {
      if (isMissingTransfersTableError(error)) {
        break;
      }
      throw error;
    }

    const page = (data ?? []) as RawTransferRow[];
    transferRows.push(...page);
    if (page.length < LEDGER_PAGE_SIZE) {
      break;
    }
  }

  const categoryIds = [
    ...new Set(transactionRows.map((transaction) => transaction.category_id)),
  ];
  const { data: categories, error: categoryError } = categoryIds.length
    ? await supabase
        .from("finance_categories")
        .select("id, name")
        .in("id", categoryIds)
    : { data: [], error: null };

  if (categoryError) {
    throw categoryError;
  }

  const categoryNames = new Map(
    (categories ?? []).map((category) => [category.id, category.name])
  );

  let incomePaise = BigInt("0");
  let expensePaise = BigInt("0");
  const accountTotals = new Map<string, bigint>(
    accounts.map((acc) => [acc.id, BigInt("0")])
  );
  const categorySet = new Set<string>();

  type SortableEntry = TransactionLedgerEntry & { createdAt: string };
  const sortableEntries: SortableEntry[] = [];

  for (const row of transactionRows) {
    const amountPaise = moneyToPaise(String(row.amount));
    if (amountPaise === null) {
      throw new Error(`Transaction ${row.id} has an invalid amount.`);
    }

    const categoryName = categoryNames.get(row.category_id) ?? "Other";
    categorySet.add(categoryName);

    const normalizedMode = row.payment_mode?.toLowerCase().trim() ?? null;
    if (row.transaction_type === "income") {
      incomePaise += amountPaise;
      if (normalizedMode && accountTotals.has(normalizedMode)) {
        accountTotals.set(
          normalizedMode,
          (accountTotals.get(normalizedMode) ?? BigInt("0")) + amountPaise
        );
      }
    } else {
      expensePaise += amountPaise;
      if (normalizedMode && accountTotals.has(normalizedMode)) {
        accountTotals.set(
          normalizedMode,
          (accountTotals.get(normalizedMode) ?? BigInt("0")) - amountPaise
        );
      }
    }

    sortableEntries.push({
      id: row.id,
      flow: row.transaction_type === "income" ? "credit" : "debit",
      date: row.transaction_date,
      category: categoryName,
      description: row.description,
      amount: formatSignedPaise(amountPaise),
      mode: normalizedMode,
      fromMode: null,
      toMode: null,
      notes: row.notes,
      editHref: `/transactions/${row.id}/edit`,
      createdAt: row.created_at,
    });
  }

  for (const transfer of transferRows) {
    const amountPaise = moneyToPaise(String(transfer.amount));
    if (amountPaise === null) {
      throw new Error(`Transfer ${transfer.id} has an invalid amount.`);
    }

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

    categorySet.add("Account Transfer");
    sortableEntries.push({
      id: `transfer:${transfer.id}`,
      flow: "transfer",
      date: transfer.transfer_date,
      category: "Account Transfer",
      description: transfer.description,
      amount: formatSignedPaise(amountPaise),
      mode: null,
      fromMode,
      toMode,
      notes: transfer.notes,
      editHref: `/transactions/transfers/${transfer.id}/edit`,
      createdAt: transfer.created_at,
    });
  }

  sortableEntries.sort((left, right) => {
    if (left.date !== right.date) {
      return left.date < right.date ? 1 : -1;
    }
    if (left.createdAt !== right.createdAt) {
      return left.createdAt < right.createdAt ? 1 : -1;
    }
    return 0;
  });

  const entries: TransactionLedgerEntry[] = sortableEntries.map((entry) => ({
    id: entry.id,
    flow: entry.flow,
    date: entry.date,
    category: entry.category,
    description: entry.description,
    amount: entry.amount,
    mode: entry.mode,
    fromMode: entry.fromMode,
    toMode: entry.toMode,
    notes: entry.notes,
    editHref: entry.editHref,
  }));

  return {
    totalIncome: formatSignedPaise(incomePaise),
    totalExpenses: formatSignedPaise(expensePaise),
    netBalance: formatSignedPaise(incomePaise - expensePaise),
    accounts,
    accountBalances: accounts.map((acc) => ({
      mode: acc.id,
      label: acc.label,
      balance: formatSignedPaise(accountTotals.get(acc.id) ?? BigInt("0")),
    })),
    categories: [...categorySet].sort((a, b) => a.localeCompare(b)),
    entries,
  };
}

export async function getFinanceTransaction(transactionId: string) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    throw authError;
  }
  if (!user) {
    return null;
  }

  const { data: transaction, error } = await supabase
    .from("finance_transactions")
    .select(
      "id, transaction_type, description, amount, transaction_date, category_id, payment_mode, notes"
    )
    .eq("id", transactionId)
    .eq("user_id", user.id)
    .is("deleted_at", null)
    .maybeSingle();

  if (error) {
    throw error;
  }
  if (!transaction) {
    return null;
  }

  const { data: category, error: categoryError } = await supabase
    .from("finance_categories")
    .select("name")
    .eq("id", transaction.category_id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (categoryError) {
    throw categoryError;
  }
  if (!category) {
    return null;
  }

  return {
    ...transaction,
    category_name: category.name,
  } satisfies EditableFinanceTransaction;
}

export async function getFinanceTransactions(limit: number) {
  const supabase = await createClient();
  const { data: rows, error } = await supabase
    .from("finance_transactions")
    .select("id, transaction_type, description, amount, transaction_date, category_id")
    .is("deleted_at", null)
    .order("transaction_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    throw error;
  }
  if (!rows?.length) {
    return [];
  }

  const categoryIds = [...new Set(rows.map((transaction) => transaction.category_id))];
  const { data: categories, error: categoryError } = await supabase
    .from("finance_categories")
    .select("id, name")
    .in("id", categoryIds);

  if (categoryError) {
    throw categoryError;
  }

  const categoryNames = new Map(categories.map((category) => [category.id, category.name]));

  return rows.map((transaction) => {
    const categoryName = categoryNames.get(transaction.category_id);
    if (!categoryName) {
      throw new Error(`Transaction ${transaction.id} has no readable category.`);
    }

    return {
      ...transaction,
      category_name: categoryName,
    };
  }) satisfies FinanceTransaction[];
}

export async function getRecentActivities(limit: number) {
  const [financeTransactions, supabase] = await Promise.all([
    getFinanceTransactions(limit),
    createClient(),
  ]);
  const [{ data: savingsRows, error: savingsError }, { data: lendingRows, error: lendingError }] =
    await Promise.all([
      supabase
        .from("savings_transactions")
        .select("id, amount, transaction_date, account_id")
        .eq("transaction_type", "deposit")
        .is("deleted_at", null)
        .order("transaction_date", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(limit),
      supabase
        .from("lending_records")
        .select("id, amount_lent, lent_date, person_id")
        .is("deleted_at", null)
        .order("lent_date", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(limit),
    ]);

  if (savingsError) {
    throw savingsError;
  }
  if (lendingError) {
    throw lendingError;
  }

  const accountIds = [...new Set((savingsRows ?? []).map((row) => row.account_id))];
  const personIds = [...new Set((lendingRows ?? []).map((row) => row.person_id))];
  const [{ data: accounts, error: accountsError }, { data: people, error: peopleError }] =
    await Promise.all([
      accountIds.length
        ? supabase
            .from("savings_accounts")
            .select("id, account_name")
            .in("id", accountIds)
        : Promise.resolve({ data: [], error: null }),
      personIds.length
        ? supabase
            .from("lending_people")
            .select("id, name")
            .in("id", personIds)
        : Promise.resolve({ data: [], error: null }),
    ]);

  if (accountsError) {
    throw accountsError;
  }
  if (peopleError) {
    throw peopleError;
  }

  const accountNames = new Map(
    (accounts ?? []).map((account) => [account.id, account.account_name])
  );
  const personNames = new Map((people ?? []).map((person) => [person.id, person.name]));
  const savingsActivities = (savingsRows ?? []).map((row) => {
    const accountName = accountNames.get(row.account_id);
    if (!accountName) {
      throw new Error(`Savings account ${row.account_id} is unavailable.`);
    }

    return {
      id: `savings:${row.id}`,
      transaction_type: "savings_deposit" as const,
      description: `Deposit to ${accountName}`,
      amount: row.amount,
      transaction_date: row.transaction_date,
      category_name: null,
    };
  });
  const lendingActivities = (lendingRows ?? []).map((row) => {
    const personName = personNames.get(row.person_id);
    if (!personName) {
      throw new Error(`Borrower ${row.person_id} is unavailable.`);
    }

    return {
      id: `lending:${row.id}`,
      transaction_type: "money_lent" as const,
      description: `Lent to ${personName}`,
      amount: row.amount_lent,
      transaction_date: row.lent_date,
      category_name: null,
    };
  });

  return [
    ...financeTransactions,
    ...savingsActivities,
    ...lendingActivities,
  ]
    .sort((left, right) =>
      left.transaction_date < right.transaction_date
        ? 1
        : left.transaction_date > right.transaction_date
          ? -1
          : 0
    )
    .slice(0, limit) satisfies RecentActivity[];
}

export { formatRupees, formatTransactionDate } from "@/lib/finance/format";
