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
