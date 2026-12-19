import { moneyToPaise } from "@/lib/finance/money";

export type LoanInterestMethod = "flat" | "reducing_balance";

const RATE_SCALE = BigInt("10000");
const MONTHLY_RATE_DENOMINATOR = BigInt("12000000");
const FIXED_SCALE = BigInt("1000000000000000000");

export function normalizeAnnualRate(value: string) {
  if (!/^(?:\d{1,2}(?:\.\d{1,4})?|100(?:\.0{1,4})?)$/.test(value)) {
    return null;
  }

  const [whole, fraction = ""] = value.split(".");
  return `${whole}.${fraction.padEnd(4, "0")}`;
}

function roundDivide(numerator: bigint, denominator: bigint) {
  return (numerator + denominator / BigInt("2")) / denominator;
}

function multiplyFixed(left: bigint, right: bigint) {
  return roundDivide(left * right, FIXED_SCALE);
}

function powerFixed(base: bigint, exponent: number) {
  let result = FIXED_SCALE;
  let factor = base;
  let remaining = exponent;

  while (remaining > 0) {
    if (remaining % 2 === 1) {
      result = multiplyFixed(result, factor);
    }
    remaining = Math.floor(remaining / 2);
    if (remaining > 0) {
      factor = multiplyFixed(factor, factor);
    }
  }

  return result;
}

function formatPaise(value: bigint) {
  const rupees = value / BigInt("100");
  const paise = (value % BigInt("100")).toString().padStart(2, "0");
  return `${rupees}.${paise}`;
}

export function calculateEmi(
  principalValue: string,
  annualRateValue: string,
  months: number,
  method: LoanInterestMethod
) {
  const principal = moneyToPaise(principalValue);
  const annualRate = normalizeAnnualRate(annualRateValue);

  if (!principal || principal <= BigInt("0") || !annualRate ||
      !Number.isInteger(months) || months < 1 || months > 1200) {
    return null;
  }

  const [wholeRate, fractionRate] = annualRate.split(".");
  const annualRateUnits =
    BigInt(wholeRate) * RATE_SCALE + BigInt(fractionRate);
  const tenure = BigInt(String(months));

  if (annualRateUnits === BigInt("0")) {
    return formatPaise(roundDivide(principal, tenure));
  }

  if (method === "flat") {
    const totalInterest = roundDivide(
      principal * annualRateUnits * tenure,
      MONTHLY_RATE_DENOMINATOR
    );
    return formatPaise(roundDivide(principal + totalInterest, tenure));
  }

  const monthlyRateFixed = roundDivide(
    annualRateUnits * FIXED_SCALE,
    MONTHLY_RATE_DENOMINATOR
  );
  const factorPower = powerFixed(FIXED_SCALE + monthlyRateFixed, months);
  const denominator = FIXED_SCALE * (factorPower - FIXED_SCALE);

  return formatPaise(
    roundDivide(principal * monthlyRateFixed * factorPower, denominator)
  );
}

export function calculateLoanPaymentSplit(
  amountValue: string,
  outstandingBalanceValue: string,
  principalValue: string,
  annualRateValue: string | null,
  method: string | null
) {
  const amount = moneyToPaise(amountValue);
  const outstandingBalance = moneyToPaise(outstandingBalanceValue);
  const principal = moneyToPaise(principalValue);
  const annualRate = normalizeAnnualRate(annualRateValue ?? "0");

  if (
    amount === null ||
    outstandingBalance === null ||
    principal === null ||
    outstandingBalance <= BigInt("0") ||
    !annualRate
  ) {
    return null;
  }

  const [wholeRate, fractionRate] = annualRate.split(".");
  const annualRateUnits =
    BigInt(wholeRate) * RATE_SCALE + BigInt(fractionRate);
  const interestBasis =
    method === "flat" ? principal : outstandingBalance;
  const interestPaid = roundDivide(
    interestBasis * annualRateUnits,
    MONTHLY_RATE_DENOMINATOR
  );
  const principalPaid = amount - interestPaid;

  if (principalPaid <= BigInt("0") || principalPaid > outstandingBalance) {
    return null;
  }

  return {
    principalPaid: formatPaise(principalPaid),
    interestPaid: formatPaise(interestPaid),
  };
}
