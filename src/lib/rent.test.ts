import assert from "node:assert/strict";
import { test } from "node:test";
import {
  addMonths,
  averageDaysLate,
  bulkLabels,
  displayStatus,
  dueDateFor,
  monthlyTrend,
  monthSummary,
  periodEnd,
  type RentRecord,
} from "./rent.ts";

function rec(over: Partial<RentRecord>): RentRecord {
  return {
    id: "r",
    tenantId: "t",
    period: "2026-11-01",
    dueDate: "2026-11-05",
    amount: 10000,
    extraCharges: 0,
    extraNote: null,
    status: "pending",
    paidOn: null,
    paidAmount: null,
    mode: null,
    proof: null,
    claimedAt: null,
    ...over,
  };
}

test("month arithmetic crosses year boundaries", () => {
  assert.equal(addMonths("2026-01-01", -2), "2025-11-01");
  assert.equal(addMonths("2026-11-01", 3), "2027-02-01");
  assert.equal(periodEnd("2028-02-01"), "2028-02-29");
  assert.equal(dueDateFor("2026-02-01", 31), "2026-02-28");
});

test("unpaid rent becomes overdue only after the due date", () => {
  assert.equal(
    displayStatus(rec({ status: "reminded" }), "2026-11-05"),
    "pending",
  );
  assert.equal(
    displayStatus(rec({ status: "requested" }), "2026-11-06"),
    "overdue",
  );
  assert.equal(
    displayStatus(rec({ status: "claimed" }), "2026-11-20"),
    "claimed",
  );
  assert.equal(displayStatus(rec({ status: "paid" }), "2026-11-20"), "paid");
});

test("month summary adds extra charges and counts statuses", () => {
  const s = monthSummary(
    [
      rec({ status: "paid", paidOn: "2026-11-04" }),
      rec({ extraCharges: 500 }),
      rec({ status: "claimed" }),
    ],
    "2026-11-10",
  );
  assert.equal(s.expected, 30500);
  assert.equal(s.collected, 10000);
  assert.equal(s.pending, 20500);
  assert.equal(s.percent, 33);
  assert.deepEqual(s.counts, { paid: 1, claimed: 1, pending: 0, overdue: 1 });
});

test("trend covers six months oldest first, with empty months as zero", () => {
  const t = monthlyTrend(
    [rec({ status: "paid", paidOn: "2026-11-05" })],
    "2026-11-01",
  );
  assert.equal(t.length, 6);
  assert.equal(t[0].period, "2026-06-01");
  assert.deepEqual(t[5], {
    period: "2026-11-01",
    expected: 10000,
    collected: 10000,
  });
  assert.equal(t[0].expected, 0);
});

test("average days late counts early payments as negative", () => {
  assert.equal(averageDaysLate([]), null);
  assert.equal(
    averageDaysLate([
      rec({ status: "paid", paidOn: "2026-11-08" }),
      rec({ status: "paid", paidOn: "2026-11-04" }),
      rec({ status: "pending" }),
    ]),
    1,
  );
});

test("bulk unit labels", () => {
  assert.deepEqual(bulkLabels("Room ", 1, 3), ["Room 1", "Room 2", "Room 3"]);
  assert.throws(() => bulkLabels("Room ", 5, 1));
  assert.throws(() => bulkLabels("Bed ", 1, 500));
});
