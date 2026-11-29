import { formatDueDate, formatINR, formatPeriod } from "./format.ts";

/**
 * Normalises an Indian mobile number to the digits-only international form
 * WhatsApp expects: "98765 43210" → "919876543210".
 */
export function toWhatsAppNumber(phone: string): string {
  let digits = phone.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  if (digits.length === 10) digits = `91${digits}`;
  if (digits.length < 11 || digits.length > 15) {
    throw new Error(`Not a valid phone number: ${phone}`);
  }
  return digits;
}

/** Opens WhatsApp (app or web) with the chat and message pre-filled. The owner taps Send. */
export function buildWhatsAppLink(phone: string, message: string): string {
  return `https://wa.me/${toWhatsAppNumber(phone)}?text=${encodeURIComponent(message)}`;
}

export type RentMessageInput = {
  tenantName: string;
  propertyName: string;
  unitLabel: string;
  period: string; // ISO date, first of month
  dueDate: string; // ISO date
  amount: number;
  duesUrl: string;
  /** True once the due date has passed: the reminder says "was due" instead of "is due". */
  overdue?: boolean;
};

export function reminderMessage(m: RentMessageInput): string {
  const when = m.overdue
    ? `was due on ${formatDueDate(m.dueDate)} and is still pending`
    : `is due on ${formatDueDate(m.dueDate)}`;
  return [
    `Hi ${m.tenantName}, a friendly reminder that rent of ${formatINR(m.amount)} for ${m.propertyName} – ${m.unitLabel} (${formatPeriod(m.period)}) ${when}.`,
    ``,
    `View details: ${m.duesUrl}`,
  ].join("\n");
}

export function collectionMessage(
  m: RentMessageInput & { upiId: string; payeeName: string },
): string {
  return [
    `Hi ${m.tenantName}, please pay rent of ${formatINR(m.amount)} for ${m.propertyName} – ${m.unitLabel} (${formatPeriod(m.period)}).`,
    ``,
    `UPI ID: ${m.upiId} (${m.payeeName})`,
    `Pay & upload screenshot: ${m.duesUrl}`,
    ``,
    `After paying, tap "I've paid" on that page. Thank you!`,
  ].join("\n");
}

const MODE_LABEL = {
  upi: "UPI",
  cash: "cash",
  bank: "bank transfer",
  other: "payment",
} as const;

/** Sent after the owner confirms a payment, so the tenant has an acknowledgment. */
export function receiptMessage(
  m: Omit<RentMessageInput, "dueDate" | "duesUrl" | "overdue"> & {
    paidOn: string;
    mode: keyof typeof MODE_LABEL;
  },
): string {
  return [
    `Hi ${m.tenantName}, received your rent of ${formatINR(m.amount)} for ${m.propertyName} – ${m.unitLabel} (${formatPeriod(m.period)}) by ${MODE_LABEL[m.mode]} on ${formatDueDate(m.paidOn)}.`,
    ``,
    `Thank you!`,
  ].join("\n");
}
