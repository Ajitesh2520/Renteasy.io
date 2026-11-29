"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import QRCode from "qrcode";
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import {
  cardClass,
  downscaleImage,
  primaryButton,
  secondaryButton,
} from "@/components/demo/ui";
import { formatDueDate, formatINR, formatPeriod } from "@/lib/format";
import {
  claimPaid,
  duesRecord,
  tenantDetails,
  today,
  useDemo,
} from "@/lib/demo/store";
import { displayStatus, totalDue } from "@/lib/rent";
import { buildUpiLink, isValidUpiId } from "@/lib/upi";

/** Demo copy of the tenant dues page (/d/[token]), plus the "I've paid" screenshot upload. */
export default function DemoDuesPage() {
  const { id } = useParams<{ id: string }>();
  const data = useDemo()!;
  const details = tenantDetails(data, id);
  const record = duesRecord(data, id);
  const owner = data.owner;
  const fileInput = useRef<HTMLInputElement>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const total = record ? totalDue(record) : 0;
  const upiLink = useMemo(() => {
    if (
      !record ||
      !owner ||
      record.status === "paid" ||
      !(total > 0) ||
      !isValidUpiId(owner.upiId)
    ) {
      return null;
    }
    return buildUpiLink({
      upiId: owner.upiId,
      payeeName: owner.payeeName,
      amount: total,
      note: `Rent ${formatPeriod(record.period)} ${details?.unit.label ?? ""}`,
    });
  }, [record, owner, total, details?.unit.label]);

  useEffect(() => {
    if (!upiLink) return setQr(null);
    let live = true;
    QRCode.toDataURL(upiLink, { margin: 1, width: 240 }).then(
      (url) => live && setQr(url),
    );
    return () => {
      live = false;
    };
  }, [upiLink]);

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !record) return;
    setError("");
    setUploading(true);
    try {
      claimPaid(record.id, await downscaleImage(file));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setUploading(false);
    }
  }

  if (!details || !owner) {
    return (
      <main className="mx-auto max-w-sm px-5 py-10">
        <h1 className="text-xl font-semibold">Link not found</h1>
        <p className="mt-2 text-zinc-400">
          Demo data lives in one browser, so this link only opens on the device
          where the demo was set up.
        </p>
      </main>
    );
  }

  const { tenant, unit, property } = details;
  const status = record ? displayStatus(record, today()) : null;

  return (
    <main className="mx-auto max-w-sm px-5 py-8">
      <p className="text-sm text-zinc-500">
        {property.name} · {unit.label}
      </p>
      <h1 className="mb-6 text-2xl font-semibold">
        Hi {tenant.fullName.split(" ")[0]}
      </h1>

      {!record ? (
        <p className="text-zinc-400">No rent is due right now.</p>
      ) : (
        <section className={`${cardClass} p-5`}>
          <p className="text-sm text-zinc-500">
            Rent for {formatPeriod(record.period)}
          </p>
          <p className="text-3xl font-semibold">{formatINR(total)}</p>
          <p
            className={`mt-1 text-sm ${status === "overdue" ? "font-medium text-red-400" : "text-zinc-400"}`}
          >
            {status === "overdue" ? "Was due" : "Due"}{" "}
            {formatDueDate(record.dueDate)}
          </p>
          {record.extraCharges > 0 && (
            <div className="mt-3 rounded-lg bg-white/5 p-3 text-sm">
              <div className="flex justify-between">
                <span>Rent</span>
                <span>{formatINR(record.amount)}</span>
              </div>
              <div className="flex justify-between">
                <span>{record.extraNote || "Extra charges"}</span>
                <span>{formatINR(record.extraCharges)}</span>
              </div>
            </div>
          )}

          {record.status === "paid" ? (
            <p className="mt-5 rounded-xl border border-emerald-400/30 bg-emerald-400/10 p-3 text-emerald-300">
              Paid on {formatDueDate(record.paidOn!)} — thank you!
            </p>
          ) : record.status === "claimed" ? (
            <div className="mt-5 flex flex-col gap-3">
              <p className="rounded-lg bg-sky-400/10 p-3 text-sky-300">
                Thanks! {owner.fullName.split(" ")[0]} will confirm once the
                money shows in their account.
              </p>
              {record.proof && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={record.proof}
                  alt="Your payment screenshot"
                  className="max-h-64 rounded-lg border border-white/10 object-contain"
                />
              )}
            </div>
          ) : upiLink ? (
            <div className="mt-5 flex flex-col items-center gap-4">
              <a href={upiLink} className={`${primaryButton} w-full py-3`}>
                Pay {formatINR(total)} with UPI
              </a>
              <p className="-mt-2 text-xs text-zinc-500">
                Opens GPay, PhonePe, Paytm or any UPI app
              </p>
              {qr && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={qr}
                  alt="UPI QR code"
                  width={240}
                  height={240}
                  className="rounded-2xl bg-white p-3 shadow-[0_0_40px_-8px_rgba(229,53,196,0.6)]"
                />
              )}
              <p className="text-center text-sm text-zinc-400">
                Or scan with any UPI app. UPI ID: <strong>{owner.upiId}</strong>
                <br />
                Payee: {owner.payeeName}
              </p>
              <hr className="w-full border-white/10" />
              <p className="text-center text-sm text-zinc-300">
                Already paid? Send the screenshot so it&apos;s confirmed
                quickly.
              </p>
              <input
                ref={fileInput}
                type="file"
                accept="image/*"
                onChange={onFile}
                className="hidden"
              />
              <button
                onClick={() => fileInput.current?.click()}
                disabled={uploading}
                className={`${secondaryButton} w-full`}
              >
                {uploading ? "Uploading…" : "I've paid – upload screenshot"}
              </button>
              {error && <p className="text-sm text-red-400">{error}</p>}
            </div>
          ) : (
            <p className="mt-5 text-sm text-zinc-400">
              Please contact {owner.fullName} to pay.
            </p>
          )}
        </section>
      )}

      {data.email && (
        <Link
          href="/demo/dashboard"
          className="mt-8 block text-center text-sm text-zinc-500 underline"
        >
          Back to owner dashboard (demo)
        </Link>
      )}
    </main>
  );
}
