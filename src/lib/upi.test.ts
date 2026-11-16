import { test } from "node:test";
import assert from "node:assert/strict";
import { buildUpiLink, isValidUpiId } from "./upi.ts";

test("accepts common UPI IDs and rejects bad ones", () => {
  assert.ok(isValidUpiId("ramesh.sharma@okhdfcbank"));
  assert.ok(isValidUpiId("9876543210@ybl"));
  assert.ok(!isValidUpiId("no-at-sign"));
  assert.ok(!isValidUpiId("a@1"));
});

test("builds a UPI link with %20 for spaces and two-decimal amount", () => {
  const link = buildUpiLink({
    upiId: "ramesh@okaxis",
    payeeName: "Ramesh Sharma",
    amount: 12000,
    note: "Rent Dec 2026 Flat 3B",
  });
  assert.equal(
    link,
    "upi://pay?pa=ramesh%40okaxis&pn=Ramesh%20Sharma&am=12000.00&cu=INR&tn=Rent%20Dec%202026%20Flat%203B",
  );
});

test("rejects zero amounts", () => {
  assert.throws(() => buildUpiLink({ upiId: "a@ybl", payeeName: "A", amount: 0, note: "x" }));
});
