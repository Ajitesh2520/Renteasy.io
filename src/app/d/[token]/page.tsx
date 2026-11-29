import type { Metadata } from "next";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { createClient } from "@/lib/supabase/server";
import { buildUpiLink, isValidUpiId } from "@/lib/upi";
import { formatDueDate, formatINR, formatPeriod } from "@/lib/format";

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
  status: string | null;
  owner_name: string;
  upi_id: string | null;
  upi_payee_name: string;
};

/**
 * Public tenant page, opened from the WhatsApp link. No login.
 * Reads only through the get_dues() database function, scoped to this token.
 * The "I've paid" screenshot upload is added in phase 5.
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
  const canPay =
    !isPaid && total > 0 && data.upi_id && isValidUpiId(data.upi_id);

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
    <main className="mx-auto max-w-sm px-5 py-10">
      <p className="text-sm text-zinc-500">
        {data.property_name} · {data.unit_label}
      </p>
      <h1 className="mb-6 text-2xl font-semibold">Hi {data.tenant_name}</h1>

      {!data.period ? (
        <p className="text-zinc-400">No rent is due right now.</p>
      ) : (
        <section className="rounded-3xl border border-white/10 bg-zinc-900/80 p-5 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.9)]">
          <p className="text-sm text-zinc-500">
            Rent for {formatPeriod(data.period)}
          </p>
          <p className="text-3xl font-semibold">{formatINR(total)}</p>
          {data.due_date && (
            <p className="mt-1 text-sm text-zinc-400">
              Due {formatDueDate(data.due_date)}
            </p>
          )}
          {Number(data.extra_charges) > 0 && (
            <p className="mt-3 text-sm text-zinc-400">
              Rent {formatINR(Number(data.amount_due))} +{" "}
              {data.extra_note || "extra charges"}{" "}
              {formatINR(Number(data.extra_charges))}
            </p>
          )}

          {isPaid ? (
            <p className="mt-5 rounded-xl border border-emerald-400/30 bg-emerald-400/10 p-3 text-emerald-300">
              Paid — thank you!
            </p>
          ) : upiLink && qrDataUrl ? (
            <div className="mt-5 flex flex-col items-center gap-4">
              <a
                href={upiLink}
                className="w-full rounded-xl bg-gradient-to-r from-brand-600 to-brand-500 px-4 py-3 text-center font-semibold text-white shadow-lg shadow-brand-600/40 hover:brightness-110"
              >
                Pay {formatINR(total)} with UPI
              </a>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={qrDataUrl}
                alt="UPI QR code"
                width={240}
                height={240}
                className="rounded-2xl bg-white p-3 shadow-[0_0_40px_-8px_rgba(229,53,196,0.6)]"
              />
              <p className="text-center text-sm text-zinc-400">
                Or scan with any UPI app. UPI ID: <strong>{data.upi_id}</strong>
                <br />
                Payee: {data.upi_payee_name}
              </p>
            </div>
          ) : (
            <p className="mt-5 text-sm text-zinc-400">
              Please contact {data.owner_name} to pay.
            </p>
          )}
        </section>
      )}
    </main>
  );
}
