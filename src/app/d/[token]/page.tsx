import type { Metadata } from "next";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { cardClass } from "@/components/demo/ui";
import { createClient } from "@/lib/supabase/server";
import { buildUpiLink, isValidUpiId } from "@/lib/upi";
import { formatDueDate, formatINR, formatPeriod } from "@/lib/format";
import { ClaimButton } from "./claim-button";
import { CopyUpiId } from "./copy-upi";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Rent due",
  robots: { index: false, follow: false },
};

type Dues = {
  tenant_name: string;
  property_name: string;
  unit_label: string;
  period: string | null;
  due_date: string | null;
  amount_due: number | null;
  extra_charges: number | null;
  extra_note: string | null;
  status: "pending" | "reminded" | "requested" | "claimed" | "paid" | null;
  owner_name: string;
  upi_id: string | null;
  upi_payee_name: string;
  paid_on: string | null;
  rejected_reason: string | null;
};

/** Today's date in India, as "YYYY-MM-DD" (the server runs in UTC). */
function todayIST() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

/**
 * Public tenant page, opened from the WhatsApp link. No login.
 * Reads only through the get_dues() database function, scoped to this token.
 */
export default async function DuesPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{32,64}$/.test(token)) notFound();

  const supabase = await createClient();
  const { data, error } = await supabase
    .rpc("get_dues", { p_token: token })
    .maybeSingle<Dues>();
  if (error || !data) notFound();

  const total = Number(data.amount_due ?? 0) + Number(data.extra_charges ?? 0);
  const isPaid = data.status === "paid";
  const isClaimed = data.status === "claimed";
  const overdue = !isPaid && !!data.due_date && data.due_date < todayIST();
  const ownerFirst = data.owner_name.split(" ")[0] || "The owner";
  const canPay =
    !isPaid && total > 0 && !!data.upi_id && isValidUpiId(data.upi_id);

  let upiLink: string | null = null;
  let qrDataUrl: string | null = null;
  if (canPay && data.period) {
    upiLink = buildUpiLink({
      upiId: data.upi_id!,
      payeeName: data.upi_payee_name,
      amount: total,
      note: `Rent ${formatPeriod(data.period)} ${data.unit_label}`,
    });
    qrDataUrl = await QRCode.toDataURL(upiLink, { margin: 1, width: 240 });
  }

  return (
    <main className="mx-auto max-w-sm px-5 py-8">
      <p className="text-sm text-zinc-500">
        {data.property_name} · {data.unit_label}
      </p>
      <h1 className="mb-6 text-2xl font-semibold">
        Hi {data.tenant_name.split(" ")[0]}
      </h1>

      {!data.period ? (
        <p className="text-zinc-400">No rent is due right now.</p>
      ) : (
        <section className={`${cardClass} p-5`}>
          <p className="text-sm text-zinc-500">
            Rent for {formatPeriod(data.period)}
          </p>
          <p className="text-3xl font-semibold">{formatINR(total)}</p>
          {data.due_date && !isPaid && (
            <p
              className={`mt-1 text-sm ${overdue ? "font-medium text-red-400" : "text-zinc-400"}`}
            >
              {overdue ? "Was due" : "Due"} {formatDueDate(data.due_date)}
            </p>
          )}
          {Number(data.extra_charges) > 0 && (
            <div className="mt-3 rounded-lg bg-white/5 p-3 text-sm">
              <div className="flex justify-between">
                <span>Rent</span>
                <span>{formatINR(Number(data.amount_due))}</span>
              </div>
              <div className="flex justify-between">
                <span>{data.extra_note || "Extra charges"}</span>
                <span>{formatINR(Number(data.extra_charges))}</span>
              </div>
            </div>
          )}

          {isPaid ? (
            <p className="mt-5 rounded-xl border border-emerald-400/30 bg-emerald-400/10 p-3 text-emerald-300">
              Paid{data.paid_on ? ` on ${formatDueDate(data.paid_on)}` : ""} —
              thank you!
            </p>
          ) : isClaimed ? (
            <div className="mt-5 flex flex-col gap-3">
              <p className="rounded-lg bg-sky-400/10 p-3 text-sky-300">
                Thanks! Your screenshot was sent. {ownerFirst} will confirm once
                the money shows in their account.
              </p>
              <ClaimButton token={token} label="Sent the wrong one? Upload again" />
            </div>
          ) : (
            <div className="mt-5 flex flex-col items-center gap-4">
              {data.rejected_reason && (
                <p className="w-full rounded-lg border border-red-400/30 bg-red-500/10 p-3 text-sm text-red-300">
                  {ownerFirst} couldn&apos;t confirm your payment: “
                  {data.rejected_reason}”. Please check, then upload the
                  screenshot again.
                </p>
              )}
              {upiLink && qrDataUrl ? (
                <>
                  <a
                    href={upiLink}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3.5 text-base font-semibold text-black shadow-[0_0_30px_-6px_rgba(16,185,129,0.7)] transition hover:bg-emerald-400 active:scale-[0.99]"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      width="20"
                      height="20"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden
                    >
                      <rect x="6" y="2" width="12" height="20" rx="2.5" />
                      <path d="M11 18h2" />
                    </svg>
                    Pay {formatINR(total)} now
                  </a>
                  <p className="-mt-2 text-center text-xs text-zinc-400">
                    Tap to open GPay, PhonePe, Paytm or any UPI app. The amount
                    is filled in for you.
                  </p>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qrDataUrl}
                    alt="UPI QR code"
                    width={240}
                    height={240}
                    className="rounded-2xl bg-white p-3 shadow-[0_0_40px_-8px_rgba(229,53,196,0.6)]"
                  />
                  <p className="text-center text-sm text-zinc-400">
                    Button didn&apos;t work? Scan this QR code, or copy the UPI
                    ID and pay {formatINR(total)} to {data.upi_payee_name}.
                  </p>
                  <CopyUpiId upiId={data.upi_id!} />
                </>
              ) : (
                <p className="text-sm text-zinc-400">
                  Please contact {data.owner_name} to pay.
                </p>
              )}
              <hr className="w-full border-white/10" />
              <p className="text-center text-sm text-zinc-300">
                Already paid? Send the screenshot so it&apos;s confirmed
                quickly.
              </p>
              <ClaimButton token={token} />
            </div>
          )}
        </section>
      )}
    </main>
  );
}
