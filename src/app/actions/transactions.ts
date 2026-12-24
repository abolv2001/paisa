"use server";

import { redirect } from "next/navigation";
import {
  DEFAULT_TRANSACTION_CATEGORIES,
  PAYMENT_MODES,
  TRANSACTION_PAYMENT_MODES,
  type FinanceTransactionType,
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

export async function updateFinanceTransactionAction(
  _previousState: TransactionFormState,
  formData: FormData
): Promise<TransactionFormState> {
  const transactionId = formData.get("transactionId");
  const descriptionValue = formData.get("description");
  const categoryValue = formData.get("categoryName");
  const amountValue = formData.get("amount");
  const transactionDate = formData.get("transactionDate");
  const paymentModeValue = formData.get("paymentMode");
  const notesValue = formData.get("notes");

  if (
    typeof transactionId !== "string" ||
    typeof descriptionValue !== "string" ||
    typeof categoryValue !== "string" ||
    typeof amountValue !== "string" ||
    typeof transactionDate !== "string" ||
    typeof paymentModeValue !== "string" ||
    typeof notesValue !== "string"
  ) {
    return { error: "Complete each required field with a valid value." };
  }

  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(transactionId)) {
    return { error: "This transaction could not be found." };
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
  if (
    !isPaymentMode(paymentModeValue) &&
    !Object.hasOwn(PAYMENT_MODES, paymentModeValue)
  ) {
    return { error: "Choose a valid payment mode." };
  }
  if (notes.length > 2000) {
    return { error: "Notes must be 2,000 characters or fewer." };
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

  const { data: existingTransaction, error: transactionLookupError } = await supabase
    .from("finance_transactions")
    .select("id, transaction_type")
    .eq("id", transactionId)
    .eq("user_id", user.id)
    .is("deleted_at", null)
    .maybeSingle();

  if (transactionLookupError) {
    console.error("Transaction lookup failed", transactionLookupError);
    return { error: "We couldn't load this transaction. Please try again." };
  }
  if (!existingTransaction) {
    return { error: "This transaction no longer exists." };
  }

  const transactionTypeValue: unknown = existingTransaction.transaction_type;
  if (
    transactionTypeValue !== "income" &&
    transactionTypeValue !== "expense"
  ) {
    return { error: "This transaction has an invalid type." };
  }
  const transactionType: FinanceTransactionType = transactionTypeValue;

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

    if (categoryInsertError) {
      console.error("Transaction category creation failed", categoryInsertError);
      return { error: "We couldn't save that category. Please try again." };
    }
    categoryId = createdCategory?.id;
  }

  if (!categoryId) {
    return { error: "We couldn't find or create that category. Please try again." };
  }

  const { data: updatedTransaction, error: updateError } = await supabase
    .from("finance_transactions")
    .update({
      category_id: categoryId,
      description,
      amount: normalizedAmount,
      transaction_date: transactionDate,
      payment_mode: paymentModeValue,
      notes: notes || null,
    })
    .eq("id", transactionId)
    .eq("user_id", user.id)
    .is("deleted_at", null)
    .select("id")
    .maybeSingle();

  if (updateError) {
    console.error("Finance transaction update failed", {
      code: updateError.code,
      message: updateError.message,
      details: updateError.details,
      hint: updateError.hint,
    });
    return {
      error:
        updateError.message ||
        "We couldn't update this transaction. Please try again.",
    };
  }
  if (!updatedTransaction) {
    return { error: "This transaction no longer exists." };
  }

  redirect("/transactions");
}

export async function createAccountTransferAction(
  _previousState: TransactionFormState,
  formData: FormData
): Promise<TransactionFormState> {
  const fromModeValue = formData.get("fromMode");
  const toModeValue = formData.get("toMode");
  const amountValue = formData.get("amount");
  const transferDate = formData.get("transferDate");
  const descriptionValue = formData.get("description");
  const notesValue = formData.get("notes");
  const clientMutationId = formData.get("clientMutationId");

  if (
    typeof fromModeValue !== "string" ||
    typeof toModeValue !== "string" ||
    typeof amountValue !== "string" ||
    typeof transferDate !== "string" ||
    typeof descriptionValue !== "string" ||
    typeof notesValue !== "string" ||
    typeof clientMutationId !== "string"
  ) {
    return { error: "Complete each required field with a valid value." };
  }

  const fromMode = fromModeValue.trim().toLowerCase();
  const toMode = toModeValue.trim().toLowerCase();
  const normalizedAmount = normalizeMoney(amountValue.trim());
  const description = descriptionValue.trim() || "Internal Transfer";
  const notes = notesValue.trim();

  if (!isPaymentMode(fromMode) || !isPaymentMode(toMode)) {
    return { error: "Choose valid source and destination accounts." };
  }
  if (fromMode === toMode) {
    return { error: "Source and destination accounts must be different." };
  }
  if (!normalizedAmount) {
    return { error: "Enter an amount greater than zero with up to two decimals." };
  }
  if (!isValidDate(transferDate)) {
    return { error: "Choose a valid transfer date." };
  }
  if (description.length > 200) {
    return { error: "Description must be 200 characters or fewer." };
  }
  if (notes.length > 2000) {
    return { error: "Notes must be 2,000 characters or fewer." };
  }
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(clientMutationId)) {
    return { error: "Refresh the page and submit the transfer again." };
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
    .from("account_transfers")
    .select("id")
    .eq("client_mutation_id", clientMutationId)
    .maybeSingle();

  if (duplicateError) {
    console.error("Transfer idempotency check failed", duplicateError);
    return { error: "We couldn't save this transfer. Ensure the account transfers migration is applied." };
  }
  if (duplicate) {
    redirect("/transactions");
  }

  const { error: insertError } = await supabase
    .from("account_transfers")
    .insert({
      user_id: user.id,
      from_mode: fromMode,
      to_mode: toMode,
      amount: normalizedAmount,
      transfer_date: transferDate,
      description,
      notes: notes || null,
      client_mutation_id: clientMutationId,
    });

  if (insertError?.code === "23505") {
    redirect("/transactions");
  }
  if (insertError) {
    console.error("Account transfer creation failed", insertError);
    return { error: "We couldn't save this transfer. Please try again." };
  }

  redirect("/transactions");
}

export async function updateAccountTransferAction(
  _previousState: TransactionFormState,
  formData: FormData
): Promise<TransactionFormState> {
  const transferId = formData.get("transferId");
  const fromModeValue = formData.get("fromMode");
  const toModeValue = formData.get("toMode");
  const amountValue = formData.get("amount");
  const transferDate = formData.get("transferDate");
  const descriptionValue = formData.get("description");
  const notesValue = formData.get("notes");

  if (
    typeof transferId !== "string" ||
    typeof fromModeValue !== "string" ||
    typeof toModeValue !== "string" ||
    typeof amountValue !== "string" ||
    typeof transferDate !== "string" ||
    typeof descriptionValue !== "string" ||
    typeof notesValue !== "string"
  ) {
    return { error: "Complete each required field with a valid value." };
  }

  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(transferId)) {
    return { error: "This transfer could not be found." };
  }

  const fromMode = fromModeValue.trim().toLowerCase();
  const toMode = toModeValue.trim().toLowerCase();
  const normalizedAmount = normalizeMoney(amountValue.trim());
  const description = descriptionValue.trim() || "Internal Transfer";
  const notes = notesValue.trim();

  if (!isPaymentMode(fromMode) || !isPaymentMode(toMode)) {
    return { error: "Choose valid source and destination accounts." };
  }
  if (fromMode === toMode) {
    return { error: "Source and destination accounts must be different." };
  }
  if (!normalizedAmount) {
    return { error: "Enter an amount greater than zero with up to two decimals." };
  }
  if (!isValidDate(transferDate)) {
    return { error: "Choose a valid transfer date." };
  }
  if (description.length > 200) {
    return { error: "Description must be 200 characters or fewer." };
  }
  if (notes.length > 2000) {
    return { error: "Notes must be 2,000 characters or fewer." };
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

  const { data: updatedTransfer, error: updateError } = await supabase
    .from("account_transfers")
    .update({
      from_mode: fromMode,
      to_mode: toMode,
      amount: normalizedAmount,
      transfer_date: transferDate,
      description,
      notes: notes || null,
    })
    .eq("id", transferId)
    .eq("user_id", user.id)
    .is("deleted_at", null)
    .select("id")
    .maybeSingle();

  if (updateError) {
    console.error("Account transfer update failed", updateError);
    return { error: "We couldn't update this transfer. Please try again." };
  }
  if (!updatedTransfer) {
    return { error: "This transfer no longer exists." };
  }

  redirect("/transactions");
}
