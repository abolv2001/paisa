"use client";

import { useActionState, useState } from "react";
import { Plus, X } from "lucide-react";
import { saveProfileSetupAction } from "@/app/actions/profile";
import { normalizePaymentAccountId } from "@/lib/finance/accounts";
import { DEFAULT_TRANSACTION_CATEGORIES } from "@/lib/finance/categories";

type ProfileSetupState = {
  error?: string;
};

const initialState: ProfileSetupState = {};

const SUGGESTED_ACCOUNTS = [
  "CASH",
  "SBI",
  "HDFC",
  "ICICI",
  "AXIS",
  "FEDERAL",
  "SIB",
  "KOTAK",
  "CANARA",
  "UPI",
];

const SUGGESTED_INCOME = [
  "Salary",
  "Business",
  "Freelance",
  ...DEFAULT_TRANSACTION_CATEGORIES.income.filter(
    (c) => c !== "Business"
  ),
];

const SUGGESTED_EXPENSE = DEFAULT_TRANSACTION_CATEGORIES.expense.filter(
  (c) => !["Loan Payment", "Insurance Payment", "Chitty Payment"].includes(c)
);

export function ProfileSetupForm({
  initialFullName,
  initialPhone,
}: {
  initialFullName: string;
  initialPhone: string;
}) {
  const [state, formAction, isPending] = useActionState(
    saveProfileSetupAction,
    initialState
  );

  const [accounts, setAccounts] = useState<string[]>(["CASH"]);
  const [customAccount, setCustomAccount] = useState("");

  const [incomeCategories, setIncomeCategories] = useState<string[]>([
    "Salary",
    "Business",
    "Other",
  ]);
  const [customIncome, setCustomIncome] = useState("");

  const [expenseCategories, setExpenseCategories] = useState<string[]>([
    "Food",
    "Transport",
    "Utilities",
    "Savings",
    "Other",
  ]);
  const [customExpense, setCustomExpense] = useState("");

  function toggleItem(list: string[], setList: (next: string[]) => void, item: string) {
    if (list.some((x) => x.toLowerCase() === item.toLowerCase())) {
      if (list.length <= 1) return;
      setList(list.filter((x) => x.toLowerCase() !== item.toLowerCase()));
    } else {
      setList([...list, item]);
    }
  }

  function addCustomItem(
    value: string,
    setValue: (v: string) => void,
    list: string[],
    setList: (next: string[]) => void
  ) {
    const trimmed = value.trim();
    if (!trimmed) return;
    if (!list.some((x) => x.toLowerCase() === trimmed.toLowerCase())) {
      setList([...list, trimmed]);
    }
    setValue("");
  }

  const serializedAccounts = JSON.stringify(
    accounts
      .map((label) => ({
        id: normalizePaymentAccountId(label),
        label: label.trim(),
      }))
      .filter((a) => a.id.length > 0)
  );

  return (
    <form action={formAction} className="mt-7 space-y-6">
      <input type="hidden" name="paymentAccountsJson" value={serializedAccounts} />
      <input
        type="hidden"
        name="incomeCategoriesJson"
        value={JSON.stringify(incomeCategories)}
      />
      <input
        type="hidden"
        name="expenseCategoriesJson"
        value={JSON.stringify(expenseCategories)}
      />

      {/* Profile Info */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="full-name" className="text-sm font-medium">
            Full name
          </label>
          <input
            id="full-name"
            name="fullName"
            type="text"
            autoComplete="name"
            required
            minLength={1}
            maxLength={120}
            defaultValue={initialFullName}
            className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground outline-none transition placeholder:text-muted focus-visible:border-primary"
            placeholder="Your name"
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="phone" className="text-sm font-medium">
            Contact number <span className="text-muted">(optional)</span>
          </label>
          <input
            id="phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            maxLength={32}
            defaultValue={initialPhone}
            className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground outline-none transition placeholder:text-muted focus-visible:border-primary"
            placeholder="Your phone number"
          />
        </div>
      </div>

      {/* 1. Bank & Cash Accounts */}
      <div className="space-y-3 rounded-2xl border border-border bg-background/50 p-4">
        <div>
          <p className="text-sm font-semibold">1. Your Bank &amp; Cash Accounts</p>
          <p className="text-xs text-muted">
            Select or add the accounts you want to track.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {[...new Set([...SUGGESTED_ACCOUNTS, ...accounts])].map((acc) => {
            const selected = accounts.some(
              (x) => x.toLowerCase() === acc.toLowerCase()
            );
            return (
              <button
                key={acc}
                type="button"
                onClick={() => toggleItem(accounts, setAccounts, acc)}
                className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  selected
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-surface text-muted hover:text-foreground"
                }`}
              >
                {acc}
                {selected && accounts.length > 1 && <X size={12} />}
              </button>
            );
          })}
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            maxLength={36}
            value={customAccount}
            onChange={(e) => setCustomAccount(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addCustomItem(
                  customAccount.toUpperCase(),
                  setCustomAccount,
                  accounts,
                  setAccounts
                );
              }
            }}
            placeholder="Add custom account (e.g. PNB, GPAY)"
            className="min-h-9 flex-1 rounded-xl border border-border bg-surface px-3 text-xs outline-none focus-visible:border-primary"
          />
          <button
            type="button"
            onClick={() =>
              addCustomItem(
                customAccount.toUpperCase(),
                setCustomAccount,
                accounts,
                setAccounts
              )
            }
            className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-border bg-surface px-3 text-xs font-semibold hover:bg-primary-soft"
          >
            <Plus size={13} />
            Add
          </button>
        </div>
      </div>

      {/* 2. Income Categories */}
      <div className="space-y-3 rounded-2xl border border-border bg-background/50 p-4">
        <div>
          <p className="text-sm font-semibold">2. Income Categories</p>
          <p className="text-xs text-muted">
            Choose the income sources you receive money from.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {[...new Set([...SUGGESTED_INCOME, ...incomeCategories])].map((cat) => {
            const selected = incomeCategories.some(
              (x) => x.toLowerCase() === cat.toLowerCase()
            );
            return (
              <button
                key={cat}
                type="button"
                onClick={() =>
                  toggleItem(incomeCategories, setIncomeCategories, cat)
                }
                className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  selected
                    ? "border-primary bg-primary-soft text-primary"
                    : "border-border bg-surface text-muted hover:text-foreground"
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            maxLength={80}
            value={customIncome}
            onChange={(e) => setCustomIncome(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addCustomItem(
                  customIncome,
                  setCustomIncome,
                  incomeCategories,
                  setIncomeCategories
                );
              }
            }}
            placeholder="Add custom income category"
            className="min-h-9 flex-1 rounded-xl border border-border bg-surface px-3 text-xs outline-none focus-visible:border-primary"
          />
          <button
            type="button"
            onClick={() =>
              addCustomItem(
                customIncome,
                setCustomIncome,
                incomeCategories,
                setIncomeCategories
              )
            }
            className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-border bg-surface px-3 text-xs font-semibold hover:bg-primary-soft"
          >
            <Plus size={13} />
            Add
          </button>
        </div>
      </div>

      {/* 3. Expense Categories */}
      <div className="space-y-3 rounded-2xl border border-border bg-background/50 p-4">
        <div>
          <p className="text-sm font-semibold">3. Expense Categories</p>
          <p className="text-xs text-muted">
            Choose the expense categories you want in your workspace.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {[...new Set([...SUGGESTED_EXPENSE, ...expenseCategories])].map(
            (cat) => {
              const selected = expenseCategories.some(
                (x) => x.toLowerCase() === cat.toLowerCase()
              );
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() =>
                    toggleItem(expenseCategories, setExpenseCategories, cat)
                  }
                  className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                    selected
                      ? "border-primary bg-primary-soft text-primary"
                      : "border-border bg-surface text-muted hover:text-foreground"
                  }`}
                >
                  {cat}
                </button>
              );
            }
          )}
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            maxLength={80}
            value={customExpense}
            onChange={(e) => setCustomExpense(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addCustomItem(
                  customExpense,
                  setCustomExpense,
                  expenseCategories,
                  setExpenseCategories
                );
              }
            }}
            placeholder="Add custom expense category"
            className="min-h-9 flex-1 rounded-xl border border-border bg-surface px-3 text-xs outline-none focus-visible:border-primary"
          />
          <button
            type="button"
            onClick={() =>
              addCustomItem(
                customExpense,
                setCustomExpense,
                expenseCategories,
                setExpenseCategories
              )
            }
            className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-border bg-surface px-3 text-xs font-semibold hover:bg-primary-soft"
          >
            <Plus size={13} />
            Add
          </button>
        </div>
      </div>

      {state.error && (
        <p
          role="alert"
          className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300"
        >
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={isPending}
        className="w-full rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:cursor-wait disabled:opacity-60"
      >
        {isPending ? "Setting up your workspace…" : "Save and continue"}
      </button>
    </form>
  );
}
