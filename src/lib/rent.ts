/**
 * Rent-cycle rules shared by the owner screens: statuses, monthly totals and trends.
 * Pure functions on plain data, so they work the same with Supabase rows or demo data.
 * Dates are ISO strings ("2026-11-05"); a period is the first of its month ("2026-11-01").
 */

export type RentStatus =
  "pending" | "reminded" | "requested" | "claimed" | "paid";
export type PaymentMode = "upi" | "cash" | "bank" | "other";
/** What the owner sees: Pending, Reminded and Requested all show as Pending until the due date passes. */
export type DisplayStatus = "paid" | "claimed" | "pending" | "overdue";

export type RentRecord = {
  id: string;
  tenantId: string;
  period: string;
  dueDate: string;
  amount: number;
  extraCharges: number;
  extraNote: string | null;
  status: RentStatus;
  paidOn: string | null;
  paidAmount: number | null;
  mode: PaymentMode | null;
  /** Payment screenshot the tenant uploaded (an image URL). */
  proof: string | null;
  claimedAt: string | null;
};

export const DISPLAY_STATUSES: DisplayStatus[] = [
  "paid",
  "claimed",
  "pending",
  "overdue",
];

/** Local calendar date as "YYYY-MM-DD". */
export function toISODate(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

/** "2026-11-29" → "2026-11-01" */
export function periodOf(isoDate: string): string {
  return `${isoDate.slice(0, 7)}-01`;
}

/** Shifts a period by whole months: addMonths("2026-01-01", -2) → "2025-11-01". */
export function addMonths(period: string, months: number): string {
  const year = Number(period.slice(0, 4));
  const month = Number(period.slice(5, 7)) - 1 + months;
  const y = year + Math.floor(month / 12);
  const m = ((month % 12) + 12) % 12;
  return `${y}-${String(m + 1).padStart(2, "0")}-01`;
}

/** Due date for a period. Due days are 1–28, so every month has one. */
export function dueDateFor(period: string, dueDay: number): string {
  const day = Math.min(Math.max(Math.trunc(dueDay), 1), 28);
  return `${period.slice(0, 8)}${String(day).padStart(2, "0")}`;
}

/** Last day of a period's month. */
export function periodEnd(period: string): string {
  const next = addMonths(period, 1);
  const d = new Date(`${next}T00:00:00Z`);
  d.setUTCDate(0);
  return d.toISOString().slice(0, 10);
}

/** Whole days from a to b (positive when b is later). */
export function daysBetween(a: string, b: string): number {
  return Math.round(
    (Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000,
  );
}

export function totalDue(
  r: Pick<RentRecord, "amount" | "extraCharges">,
): number {
  return r.amount + (r.extraCharges || 0);
}

export function displayStatus(
  r: Pick<RentRecord, "status" | "dueDate">,
  today: string,
): DisplayStatus {
  if (r.status === "paid") return "paid";
  if (r.status === "claimed") return "claimed";
  return r.dueDate < today ? "overdue" : "pending";
}

export type MonthSummary = {
  expected: number;
  collected: number;
  pending: number;
  /** Collected as a whole-number percentage of expected (0 when nothing is expected). */
  percent: number;
  counts: Record<DisplayStatus, number>;
};

/** Totals for one month's rent records. */
export function monthSummary(
  records: RentRecord[],
  today: string,
): MonthSummary {
  const counts: Record<DisplayStatus, number> = {
    paid: 0,
    claimed: 0,
    pending: 0,
    overdue: 0,
  };
  let expected = 0;
  let collected = 0;
  for (const r of records) {
    const due = totalDue(r);
    expected += due;
    if (r.status === "paid") collected += r.paidAmount ?? due;
    counts[displayStatus(r, today)] += 1;
  }
  const pending = Math.max(expected - collected, 0);
  const percent = expected > 0 ? Math.round((collected / expected) * 100) : 0;
  return { expected, collected, pending, percent, counts };
}

export type TrendPoint = {
  period: string;
  expected: number;
  collected: number;
};

/** Expected vs. collected for the `months` periods ending with `lastPeriod`, oldest first. */
export function monthlyTrend(
  records: RentRecord[],
  lastPeriod: string,
  months = 6,
): TrendPoint[] {
  const points: TrendPoint[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const period = addMonths(lastPeriod, -i);
    const inMonth = records.filter((r) => r.period === period);
    const s = monthSummary(inMonth, "0000-00-00");
    points.push({ period, expected: s.expected, collected: s.collected });
  }
  return points;
}

/**
 * Average days tenants paid after the due date (negative means early), over paid records.
 * Returns null when nothing has been paid yet.
 */
export function averageDaysLate(records: RentRecord[]): number | null {
  const paid = records.filter((r) => r.status === "paid" && r.paidOn);
  if (paid.length === 0) return null;
  const total = paid.reduce(
    (sum, r) => sum + daysBetween(r.dueDate, r.paidOn!),
    0,
  );
  return Math.round((total / paid.length) * 10) / 10;
}

/** Labels for adding units in bulk: bulkLabels("Room ", 1, 3) → ["Room 1", "Room 2", "Room 3"]. */
export function bulkLabels(prefix: string, from: number, to: number): string[] {
  if (
    !Number.isInteger(from) ||
    !Number.isInteger(to) ||
    from < 0 ||
    to < from
  ) {
    throw new Error("Enter a valid range, e.g. 1 to 10");
  }
  if (to - from >= 200) throw new Error("Add at most 200 units at a time");
  const labels: string[] = [];
  for (let n = from; n <= to; n++) labels.push(`${prefix}${n}`.trim());
  return labels;
}
