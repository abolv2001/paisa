import "server-only";
import {
  moneyFromPaise,
  moneyToPaise,
  sumMoneyAmounts,
} from "@/lib/finance/money";
import { createClient } from "@/lib/supabase/server";

export async function getLendingLedger() {
  const supabase = await createClient();
  const { data: records, error } = await supabase
    .from("lending_records")
    .select(
      "id, amount_lent, lent_date, expected_return_date, payment_mode, notes, person_id"
    )
    .is("deleted_at", null)
    .order("lent_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) {
    throw error;
  }
  if (!records?.length) {
    return [];
  }

  const personIds = [...new Set(records.map((record) => record.person_id))];
  const { data: people, error: peopleError } = await supabase
    .from("lending_people")
    .select("id, name")
    .in("id", personIds)
    .is("deleted_at", null);

  if (peopleError) {
    throw peopleError;
  }

  const { data: repayments, error: repaymentsError } = await supabase
    .from("lending_repayments")
    .select("lending_record_id, amount_received")
    .in(
      "lending_record_id",
      records.map((record) => record.id)
    )
    .is("deleted_at", null);

  if (repaymentsError) {
    throw repaymentsError;
  }

  const receivedAmounts = new Map<string, Array<string | number>>();
  for (const repayment of repayments ?? []) {
    const amounts = receivedAmounts.get(repayment.lending_record_id) ?? [];
    amounts.push(repayment.amount_received);
    receivedAmounts.set(repayment.lending_record_id, amounts);
  }

  const personNames = new Map((people ?? []).map((person) => [person.id, person.name]));

  return records.map((record) => {
    const personName = personNames.get(record.person_id);
    if (!personName) {
      throw new Error(`Borrower ${record.person_id} is unavailable.`);
    }

    const amountReceived = sumMoneyAmounts(receivedAmounts.get(record.id) ?? []);
    const amountLentPaise = moneyToPaise(String(record.amount_lent));
    const amountReceivedPaise = moneyToPaise(amountReceived);
    if (amountLentPaise === null || amountReceivedPaise === null) {
      throw new Error(`Lending record ${record.id} has an invalid amount.`);
    }

    return {
      ...record,
      person_name: personName,
      amount_received: amountReceived,
      remaining_amount: moneyFromPaise(
        amountLentPaise > amountReceivedPaise
          ? amountLentPaise - amountReceivedPaise
          : BigInt("0")
      ),
    };
  });
}

export async function getInsuranceLedger() {
  const supabase = await createClient();
  const { data: policies, error } = await supabase
    .from("insurance_policies")
    .select(
      "id, policy_type, policy_name, company_name, coverage_amount, premium_amount, premium_frequency, start_date, maturity_date, maturity_amount, paid_before_tracking, renewal_date, status"
    )
    .is("deleted_at", null)
    .order("policy_name", { ascending: true });

  if (error) {
    throw error;
  }
  if (!policies?.length) {
    return [];
  }

  const { data: payments, error: paymentError } = await supabase
    .from("insurance_payments")
    .select("policy_id, amount")
    .in(
      "policy_id",
      policies.map((policy) => policy.id)
    )
    .is("deleted_at", null);

  if (paymentError) {
    throw paymentError;
  }

  const paidAmounts = new Map<string, Array<string | number>>();
  for (const payment of payments ?? []) {
    const amounts = paidAmounts.get(payment.policy_id) ?? [];
    amounts.push(payment.amount);
    paidAmounts.set(payment.policy_id, amounts);
  }

  return policies.map((policy) => {
    const paidAmount = sumMoneyAmounts([
      policy.paid_before_tracking,
      ...(paidAmounts.get(policy.id) ?? []),
    ]);

    return {
      ...policy,
      paid_amount: paidAmount,
      remaining_premium_amount:
        policy.policy_type === "life"
          ? calculateRemainingPremiumAmount(policy, paidAmount)
          : null,
    };
  });
}

function calculateRemainingPremiumAmount(
  policy: {
    start_date: string;
    maturity_date: string | null;
    premium_amount: string | number;
    premium_frequency: string;
  },
  paidAmount: string
) {
  if (!policy.maturity_date) {
    return null;
  }

  const monthsPerPayment: Record<string, number> = {
    monthly: 1,
    quarterly: 3,
    half_yearly: 6,
    yearly: 12,
  };
  const frequencyMonths = monthsPerPayment[policy.premium_frequency];
  if (!frequencyMonths) {
    throw new Error(`Unsupported insurance premium frequency: ${policy.premium_frequency}`);
  }

  const start = new Date(`${policy.start_date}T00:00:00.000Z`);
  const maturity = new Date(`${policy.maturity_date}T00:00:00.000Z`);
  const termMonths =
    (maturity.getUTCFullYear() - start.getUTCFullYear()) * 12 +
    maturity.getUTCMonth() -
    start.getUTCMonth();
  const scheduledPayments = Math.max(
    1,
    Math.ceil(termMonths / frequencyMonths)
  );
  const premiumPaise = moneyToPaise(String(policy.premium_amount));
  const paidPaise = moneyToPaise(paidAmount);
  if (premiumPaise === null || paidPaise === null) {
    throw new Error("Cannot calculate remaining insurance premiums from invalid amounts.");
  }

  const totalPremiumPaise = premiumPaise * BigInt(scheduledPayments);
  const remainingPaise =
    totalPremiumPaise > paidPaise ? totalPremiumPaise - paidPaise : BigInt("0");

  return moneyFromPaise(remainingPaise);
}

export async function getChittyLedger() {
  const supabase = await createClient();
  const { data: chitties, error } = await supabase
    .from("chitties")
    .select(
      "id, name, total_amount, monthly_installment, total_tenure_months, start_date, end_date, due_day, status"
    )
    .is("deleted_at", null)
    .order("start_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) {
    throw error;
  }
  if (!chitties?.length) {
    return [];
  }

  const { data: payments, error: paymentError } = await supabase
    .from("chitty_payments")
    .select("chitty_id, amount")
    .in(
      "chitty_id",
      chitties.map((chitty) => chitty.id)
    )
    .eq("payment_status", "paid")
    .is("deleted_at", null);

  if (paymentError) {
    throw paymentError;
  }

  const paidAmounts = new Map<string, Array<string | number>>();
  for (const payment of payments ?? []) {
    const amounts = paidAmounts.get(payment.chitty_id) ?? [];
    amounts.push(payment.amount);
    paidAmounts.set(payment.chitty_id, amounts);
  }

  return chitties.map((chitty) => ({
    ...chitty,
    paid_amount: sumMoneyAmounts(paidAmounts.get(chitty.id) ?? []),
  }));
}
