import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildWhatsAppLink,
  collectionMessage,
  receiptMessage,
  reminderMessage,
  toWhatsAppNumber,
} from "./whatsapp.ts";

test("normalises Indian numbers", () => {
  assert.equal(toWhatsAppNumber("98765 43210"), "919876543210");
  assert.equal(toWhatsAppNumber("+91 98765-43210"), "919876543210");
  assert.equal(toWhatsAppNumber("09876543210"), "919876543210");
  assert.throws(() => toWhatsAppNumber("12345"));
});

test("builds an encoded wa.me link", () => {
  assert.equal(
    buildWhatsAppLink("9876543210", "Hi Rahul\nPay ₹500"),
    "https://wa.me/919876543210?text=Hi%20Rahul%0APay%20%E2%82%B9500",
  );
});

const input = {
  tenantName: "Rahul",
  propertyName: "Sai Residency",
  unitLabel: "Flat 3B",
  period: "2026-12-01",
  dueDate: "2026-12-05",
  amount: 12000,
  duesUrl: "https://example.vercel.app/d/abc",
};

test("reminder mentions amount, unit and due date", () => {
  const msg = reminderMessage(input);
  assert.match(msg, /₹12,000/);
  assert.match(msg, /Flat 3B/);
  assert.match(msg, /5 Dec/);
});

test("collection message includes the UPI ID and dues link", () => {
  const msg = collectionMessage({
    ...input,
    upiId: "ramesh@okaxis",
    payeeName: "Ramesh",
  });
  assert.match(msg, /ramesh@okaxis/);
  assert.match(msg, /example\.vercel\.app\/d\/abc/);
});

test("overdue reminder says the rent was due", () => {
  assert.match(
    reminderMessage({ ...input, overdue: true }),
    /was due on 5 Dec and is still pending/,
  );
});

test("receipt confirms amount, mode and date", () => {
  const msg = receiptMessage({ ...input, paidOn: "2026-12-04", mode: "cash" });
  assert.match(msg, /received your rent of ₹12,000/);
  assert.match(msg, /by cash on 4 Dec/);
});
