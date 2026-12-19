"use server";

import { redirect } from "next/navigation";
import {
  DEFAULT_TRANSACTION_CATEGORIES,
  TRANSACTION_PAYMENT_MODES,
} from "@/lib/finance/categories";
import { normalizeMoney } from "@/lib/finance/money";
import { createClient } from "@/lib/supabase/server";

export type TransactionFormState = {
  error?: string;
};

function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isPaymentMode(value: string): value is keyof typeof TRANSACTION_PAYMENT_MODES {
  return Object.hasOwn(TRANSACTION_PAYMENT_MODES, value);
}

export async function createFinanceTransactionAction(
  _previousState: TransactionFormState,
  formData: FormData
): Promise<TransactionFormState> {
  const transactionType = formData.get("transactionType");
  const descriptionValue = formData.get("description");
  const categoryValue = formData.get("categoryName");
  const amountValue = formData.get("amount");
  const transactionDate = formData.get("transactionDate");
  const paymentModeValue = formData.get("paymentMode");
  const notesValue = formData.get("notes");
  const clientMutationId = formData.get("clientMutationId");

  if (
    (transactionType !== "income" && transactionType !== "expense") ||
    typeof descriptionValue !== "string" ||
    typeof categoryValue !== "string" ||
    typeof amountValue !== "string" ||
    typeof transactionDate !== "string" ||
    typeof paymentModeValue !== "string" ||
    typeof notesValue !== "string" ||
    typeof clientMutationId !== "string"
  ) {
    return { error: "Complete each required field with a valid value." };
  }

  const description = descriptionValue.trim();
  const categoryName = categoryValue.trim();
  const normalizedAmount = normalizeMoney(amountValue.trim());
  const notes = notesValue.trim();

  if (description.length < 1 || description.length > 200) {
    return { error: "Description must be between 1 and 200 characters." };
  }
  if (categoryName.length < 1 || categoryName.length > 80) {
    return { error: "Category must be between 1 and 80 characters." };
  }
  if (!normalizedAmount) {
    return { error: "Enter an amount greater than zero with up to two decimals." };
  }
  if (!isValidDate(transactionDate)) {
    return { error: "Choose a valid transaction date." };
  }
  if (!isPaymentMode(paymentModeValue)) {
    return { error: "Choose a valid payment mode." };
  }
  if (notes.length > 2000) {
    return { error: "Notes must be 2,000 characters or fewer." };
  }
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(clientMutationId)) {
    return { error: "Refresh the page and submit the transaction again." };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    throw authError;
  }
  if (!user) {
    redirect("/login");
  }

  const { data: duplicate, error: duplicateError } = await supabase
    .from("finance_transactions")
    .select("id")
    .eq("client_mutation_id", clientMutationId)
    .maybeSingle();

  if (duplicateError) {
    console.error("Transaction idempotency check failed", duplicateError);
    return { error: "We couldn't check whether this entry was already saved." };
  }
  if (duplicate) {
    redirect("/transactions");
  }

  const { data: categories, error: categoriesError } = await supabase
    .from("finance_categories")
    .select("id, name")
    .eq("user_id", user.id)
    .eq("category_type", transactionType)
    .is("deleted_at", null);

  if (categoriesError) {
    console.error("Transaction category lookup failed", categoriesError);
    return { error: "We couldn't load your categories. Please try again." };
  }

  const normalizedCategoryName = categoryName.toLocaleLowerCase("en");
  let categoryId = categories.find(
    (category) => category.name.toLocaleLowerCase("en") === normalizedCategoryName
  )?.id;

  if (!categoryId) {
    const builtInCategory = DEFAULT_TRANSACTION_CATEGORIES[transactionType].find(
      (name) => name.toLocaleLowerCase("en") === normalizedCategoryName
    );
    const { data: createdCategory, error: categoryInsertError } = await supabase
      .from("finance_categories")
      .insert({
        user_id: user.id,
        category_type: transactionType,
        name: builtInCategory ?? categoryName,
      })
      .select("id")
      .maybeSingle();

    if (categoryInsertError?.code === "23505") {
      const { data: categoriesAfterConflict, error: retryError } = await supabase
        .from("finance_categories")
        .select("id, name")
        .eq("user_id", user.id)
        .eq("category_type", transactionType)
        .is("deleted_at", null);

      if (retryError) {
        console.error("Transaction category retry failed", retryError);
        return { error: "We couldn't save that category. Please try again." };
      }

      categoryId = categoriesAfterConflict.find(
        (category) => category.name.toLocaleLowerCase("en") === normalizedCategoryName
      )?.id;
    } else if (categoryInsertError) {
      console.error("Transaction category creation failed", categoryInsertError);
      return { error: "We couldn't save that category. Please try again." };
    } else {
      categoryId = createdCategory?.id;
    }
  }

  if (!categoryId) {
    return { error: "We couldn't find or create that category. Please try again." };
  }

  const { error: transactionError } = await supabase
    .from("finance_transactions")
    .insert({
      user_id: user.id,
      category_id: categoryId,
      transaction_type: transactionType,
      description,
      amount: normalizedAmount,
      transaction_date: transactionDate,
      payment_mode: paymentModeValue,
      notes: notes || null,
      client_mutation_id: clientMutationId,
    });

  if (transactionError?.code === "23505") {
    redirect("/transactions");
  }
  if (transactionError) {
    console.error("Finance transaction creation failed", transactionError);
    return { error: "We couldn't save this transaction. Please try again." };
  }

  redirect("/transactions");
}
