/** Basic shape check for a UPI ID / VPA, e.g. "ramesh.sharma@okhdfcbank". */
export const UPI_ID_PATTERN = /^[A-Za-z0-9._-]{2,255}@[A-Za-z]{2,64}$/;

export function isValidUpiId(upiId: string): boolean {
  return UPI_ID_PATTERN.test(upiId.trim());
}

export type UpiPayment = {
  upiId: string;
  payeeName: string;
  amount: number;
  note: string;
};

/**
 * Builds a UPI deep link. Tapping it on a phone opens GPay / PhonePe / Paytm
 * with the payee and amount filled in; the same string is encoded into the QR.
 *
 * Uses encodeURIComponent (spaces → %20) rather than URLSearchParams (spaces → "+"),
 * because some UPI apps show "+" literally.
 */
export function buildUpiLink({ upiId, payeeName, amount, note }: UpiPayment): string {
  if (!isValidUpiId(upiId)) throw new Error(`Invalid UPI ID: ${upiId}`);
  if (!(amount > 0)) throw new Error("Amount must be greater than zero");

  const params: [string, string][] = [
    ["pa", upiId.trim()],
    ["pn", payeeName.trim().slice(0, 50)],
    ["am", amount.toFixed(2)],
    ["cu", "INR"],
    ["tn", note.trim().slice(0, 50)],
  ];
  return `upi://pay?${params.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("&")}`;
}
