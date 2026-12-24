export function normalizeMoney(value: string, allowZero = false) {
  if (!/^\d{1,12}(?:\.\d{1,2})?$/.test(value)) {
    return null;
  }

  const [whole, fraction = ""] = value.split(".");
  const normalizedWhole = whole.replace(/^0+(?=\d)/, "");
  const normalizedFraction = fraction.padEnd(2, "0");
  if (!allowZero && /^0+$/.test(normalizedWhole + normalizedFraction)) {
    return null;
  }

  return `${normalizedWhole}.${normalizedFraction}`;
}

export function moneyToPaise(value: string) {
  const normalized = normalizeMoney(value, true);
  if (!normalized) {
    return null;
  }

  const [whole, fraction] = normalized.split(".");
  return BigInt(whole) * BigInt("100") + BigInt(fraction);
}

export function moneyFromPaise(paise: bigint) {
  return `${paise / BigInt("100")}.${(paise % BigInt("100"))
    .toString()
    .padStart(2, "0")}`;
}

export function sumMoneyAmounts(values: Array<string | number>) {
  const total = values.reduce((sum, value) => {
    const paise = moneyToPaise(String(value));
    if (paise === null) {
      throw new Error("Cannot total an invalid monetary amount.");
    }
    return sum + paise;
  }, BigInt("0"));

  return moneyFromPaise(total);
}
