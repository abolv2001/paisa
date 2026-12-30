import { PAYMENT_MODES, TRANSACTION_PAYMENT_MODES } from "@/lib/finance/categories";

export type PaymentAccountOption = {
  id: string;
  label: string;
};

export const DEFAULT_PAYMENT_ACCOUNTS: PaymentAccountOption[] = [
  { id: "sib", label: "SIB" },
  { id: "kotak", label: "KOTAK" },
  { id: "canara", label: "CANARA" },
  { id: "cash", label: "CASH" },
];

export function normalizePaymentAccountId(label: string) {
  return label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 36);
}

export function isValidPaymentModeKey(value: string) {
  const trimmed = value.trim().toLowerCase();
  return trimmed.length >= 1 && trimmed.length <= 40 && /^[a-z0-9_-]+$/.test(trimmed);
}

export function getPaymentModeLabel(
  mode: string | null | undefined,
  accounts?: PaymentAccountOption[]
) {
  if (!mode) {
    return "—";
  }
  const normalized = mode.toLowerCase().trim();
  const custom = accounts?.find((a) => a.id.toLowerCase() === normalized);
  if (custom) {
    return custom.label;
  }
  if (Object.hasOwn(TRANSACTION_PAYMENT_MODES, normalized)) {
    return TRANSACTION_PAYMENT_MODES[
      normalized as keyof typeof TRANSACTION_PAYMENT_MODES
    ];
  }
  if (Object.hasOwn(PAYMENT_MODES, normalized)) {
    return PAYMENT_MODES[normalized as keyof typeof PAYMENT_MODES];
  }
  return mode.toUpperCase();
}
