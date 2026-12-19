import "server-only";
import { createClient } from "@/lib/supabase/server";
import { moneyToPaise } from "@/lib/finance/money";
import { TRANSACTION_PAYMENT_MODES } from "@/lib/finance/categories";

const PAGE_SIZE = 1000;

type ReportTransaction = {
  id: string;
  transaction_type: "income" | "expense";
  amount: string | number;
  transaction_date: string;
  payment_mode: string | null;
  category_id: string;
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

export async function getMonthlyFinanceReport(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);
  const startDate = `${month}-01`;
  const endDate = new Date(Date.UTC(year, monthNumber, 1))
    .toISOString()
    .slice(0, 10);
  const supabase = await createClient();
  const transactions: ReportTransaction[] = [];

  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await supabase
      .from("finance_transactions")
      .select(
        "id, transaction_type, amount, transaction_date, payment_mode, category_id"
      )
      .is("deleted_at", null)
      .order("id", { ascending: true })
      .range(offset, offset + PAGE_SIZE - 1);

    if (error) {
      throw error;
    }

    const page = data ?? [];
    transactions.push(...page);
    if (page.length < PAGE_SIZE) {
      break;
    }
  }

  let incomeTotal = BigInt("0");
  let expenseTotal = BigInt("0");
  const categoryTotals = new Map<string, bigint>();
  const accountTotals = new Map<string, bigint>(
    Object.keys(TRANSACTION_PAYMENT_MODES).map((mode) => [
      mode,
      BigInt("0"),
    ])
  );

  for (const transaction of transactions) {
    const amount = moneyToPaise(String(transaction.amount));
    if (amount === null) {
      throw new Error(`Transaction ${transaction.id} has an invalid amount.`);
    }

    if (transaction.payment_mode) {
      const mode = transaction.payment_mode.toLowerCase().trim();
      if (accountTotals.has(mode)) {
        const signedAmount =
          transaction.transaction_type === "income" ? amount : -amount;
        accountTotals.set(
          mode,
          (accountTotals.get(mode) ?? BigInt("0")) + signedAmount
        );
      }
    }

    if (
      transaction.transaction_date < startDate ||
      transaction.transaction_date >= endDate
    ) {
      continue;
    }

    if (transaction.transaction_type === "income") {
      incomeTotal += amount;
    } else {
      expenseTotal += amount;
      categoryTotals.set(
        transaction.category_id,
        (categoryTotals.get(transaction.category_id) ?? BigInt("0")) + amount
      );
    }
  }

  const categoryIds = [...categoryTotals.keys()];
  const { data: categories, error: categoriesError } = categoryIds.length
    ? await supabase
        .from("finance_categories")
        .select("id, name")
        .in("id", categoryIds)
    : { data: [], error: null };

  if (categoriesError) {
    throw categoriesError;
  }

  const categoryNames = new Map(
    (categories ?? []).map((category) => [category.id, category.name])
  );
  const expenseCategories = [...categoryTotals.entries()]
    .map(([categoryId, amount]) => {
      const name = categoryNames.get(categoryId);
      if (!name) {
        throw new Error(`Expense category ${categoryId} is unavailable.`);
      }

      return { id: categoryId, name, amount: formatPaise(amount) };
    })
    .sort((left, right) => {
      const leftAmount = moneyToPaise(left.amount) ?? BigInt("0");
      const rightAmount = moneyToPaise(right.amount) ?? BigInt("0");
      return leftAmount > rightAmount ? -1 : leftAmount < rightAmount ? 1 : 0;
    });

  return {
    incomeTotal: formatPaise(incomeTotal),
    expenseTotal: formatPaise(expenseTotal),
    expenseCategories,
    accountBalances: Object.entries(TRANSACTION_PAYMENT_MODES).map(
      ([mode, label]) => ({
        mode,
        label,
        balance: formatPaise(accountTotals.get(mode) ?? BigInt("0")),
      })
    ),
  };
}
