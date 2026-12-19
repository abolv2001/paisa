import "server-only";
import { createClient } from "@/lib/supabase/server";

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

export function formatRupees(amount: string | number) {
  const match = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(String(amount));
  if (!match) {
    throw new Error("Cannot format an invalid monetary amount.");
  }

  const [, sign, wholePart, fractionPart = ""] = match;
  const fraction = fractionPart.padEnd(2, "0");
  let digits = wholePart.replace(/^0+(?=\d)/, "");

  if (fraction >= "50") {
    const incremented = digits.split("");
    let carry = true;

    for (let index = incremented.length - 1; index >= 0 && carry; index -= 1) {
      if (incremented[index] === "9") {
        incremented[index] = "0";
      } else {
        incremented[index] = String(Number(incremented[index]) + 1);
        carry = false;
      }
    }

    digits = carry ? `1${incremented.join("")}` : incremented.join("");
  }

  const lastThree = digits.slice(-3);
  const preceding = digits.slice(0, -3);
  const grouped = preceding
    ? `${preceding.replace(/\B(?=(\d{2})+(?!\d))/g, ",")},${lastThree}`
    : lastThree;

  return `${sign}₹${grouped}`;
}

export function formatTransactionDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}
