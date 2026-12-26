"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { TrendChart } from "@/components/demo/trend-chart";
import {
  cardClass,
  Field,
  inputClass,
  Modal,
  primaryButton,
  secondaryButton,
  segmentOff,
  segmentOn,
  segmentTrack,
  smallButton,
  StatusBadge,
  statusLabel,
  WhatsAppIcon,
} from "@/components/demo/ui";
import { formatDueDate, formatINR, formatPeriod } from "@/lib/format";
import {
  dashboardRows,
  messageFor,
  whatsAppLinkFor,
  type DashboardRow,
} from "@/lib/demo/rows";
import { buildSampleData } from "@/lib/demo/sample";
import {
  activeTenantOf,
  ensureMonthRecords,
  logMessage,
  markPaid,
  rejectClaim,
  replaceData,
  setExtraCharges,
  today,
  useDemo,
  type MessageKind,
  type Owner,
} from "@/lib/demo/store";
import {
  addMonths,
  averageDaysLate,
  DISPLAY_STATUSES,
  monthlyTrend,
  monthSummary,
  periodOf,
  type DisplayStatus,
  type PaymentMode,
} from "@/lib/rent";

const MESSAGE_LABEL: Record<MessageKind, string> = {
  reminder: "Reminder sent",
  request: "Rent details sent",
  receipt: "Receipt sent",
};

const TILE_COLOR: Record<DisplayStatus, string> = {
  paid: "text-emerald-300",
  claimed: "text-sky-300",
  pending: "text-amber-300",
  overdue: "text-red-400",
};

const MODE_LABEL: Record<PaymentMode, string> = {
  upi: "UPI",
  cash: "cash",
  bank: "bank transfer",
  other: "other",
};

export default function DashboardPage() {
  const data = useDemo()!;
  const owner = data.owner!;
  const now = today();
  const period = periodOf(now);

  useEffect(() => ensureMonthRecords(today()), []);

  const rows = useMemo(
    () => dashboardRows(data, period, now),
    [data, period, now],
  );
  const summary = useMemo(
    () =>
      monthSummary(
        rows.map((r) => r.record),
        now,
      ),
    [rows, now],
  );
  const trend = useMemo(
    () => monthlyTrend(data.records, period),
    [data.records, period],
  );
  const daysLate = useMemo(
    () =>
      averageDaysLate(
        data.records.filter((r) => r.period >= addMonths(period, -5)),
      ),
    [data.records, period],
  );
  const occupied = data.units.filter((u) => activeTenantOf(data, u.id)).length;

  const [filter, setFilter] = useState<DisplayStatus | "all">("all");
  const [bulk, setBulk] = useState(false);
  const [detail, setDetail] = useState<string | null>(null);
  const [review, setReview] = useState<string | null>(null);

  const visible =
    filter === "all" ? rows : rows.filter((r) => r.status === filter);
  const unpaid = rows.filter(
    (r) => r.status === "pending" || r.status === "overdue",
  );
  const claimed = rows.filter((r) => r.status === "claimed");
  const detailRow = rows.find((r) => r.record.id === detail) ?? null;
  const reviewRow = rows.find((r) => r.record.id === review) ?? null;

  if (data.properties.length === 0 || data.tenants.length === 0) {
    return (
      <EmptyDashboard
        hasProperties={data.properties.length > 0}
        owner={owner}
      />
    );
  }

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-4 px-4 pt-6">
      <div>
        <p className="text-sm text-zinc-500">
          Hi {owner.fullName.split(" ")[0]}
        </p>
        <h1 className="text-2xl font-semibold">{formatPeriod(period)} rent</h1>
      </div>

      {/* Collected vs pending */}
      <section className="spot overflow-hidden rounded-3xl border border-brand-500/30 bg-gradient-to-br from-brand-700/60 via-zinc-900 to-zinc-950 p-5 shadow-[0_20px_50px_-20px_rgba(229,53,196,0.55)]">
        <div className="pointer-events-none absolute -top-16 -right-16 h-48 w-48 rounded-full bg-brand-500/30 blur-3xl" />
        <div className="relative flex items-end justify-between gap-4">
          <div>
            <p className="text-sm text-brand-300">Collected</p>
            <p className="text-4xl font-bold tracking-tight text-white">
              {formatINR(summary.collected)}
            </p>
            <p className="text-sm text-zinc-400">
              of {formatINR(summary.expected)} expected
            </p>
          </div>
          <div className="text-right">
            <p className="text-4xl font-bold tracking-tight text-brand-400 drop-shadow-[0_0_18px_rgba(229,53,196,0.6)]">
              {summary.percent}%
            </p>
            <p className="text-sm text-zinc-400">
              {formatINR(summary.pending)} pending
            </p>
          </div>
        </div>
        <div className="relative mt-5 h-2.5 overflow-hidden rounded-full bg-black/50 shadow-inner shadow-black">
          <div
            className="h-full rounded-full bg-gradient-to-r from-brand-600 to-brand-400 shadow-[0_0_14px_rgba(229,53,196,0.8)]"
            style={{ width: `${summary.percent}%` }}
          />
        </div>
      </section>

      {/* Status counts, which double as list filters */}
      <section className="grid grid-cols-4 gap-2">
        {DISPLAY_STATUSES.map((s) => (
          <button
            key={s}
            onClick={() => setFilter(filter === s ? "all" : s)}
            aria-pressed={filter === s}
            className={`${cardClass} p-3 text-left transition active:scale-[0.97] ${filter === s ? "border-brand-500/60 shadow-[0_0_24px_-6px_rgba(229,53,196,0.7)]" : "hover:border-white/20"}`}
          >
            <p className={`text-2xl font-bold ${TILE_COLOR[s]}`}>
              {summary.counts[s]}
            </p>
            <p className="text-xs text-zinc-400 sm:text-sm">{statusLabel(s)}</p>
          </button>
        ))}
      </section>

      <section className="grid grid-cols-2 gap-2">
        <div className={`${cardClass} p-4`}>
          <p className="text-sm text-zinc-500">Occupancy</p>
          <p className="text-xl font-semibold">
            {occupied} / {data.units.length}{" "}
            <span className="text-sm font-normal text-zinc-500">units</span>
          </p>
        </div>
        <div className={`${cardClass} p-4`}>
          <p className="text-sm text-zinc-500">Avg. payment time</p>
          <p className="text-xl font-semibold">
            {daysLate === null
              ? "—"
              : daysLate === 0
                ? "On time"
                : `${Math.abs(daysLate)} days ${daysLate > 0 ? "late" : "early"}`}
          </p>
        </div>
      </section>

      {claimed.length > 0 && (
        <section className="spot rounded-2xl border border-sky-400/30 bg-sky-400/10 p-4 shadow-[0_12px_32px_-12px_rgba(56,189,248,0.35)]">
          <p className="mb-2 font-medium text-sky-300">
            {claimed.length} payment{claimed.length > 1 ? "s" : ""} to confirm
          </p>
          <ul className="flex flex-col gap-2">
            {claimed.map((r) => (
              <li
                key={r.record.id}
                className="flex items-center justify-between gap-3"
              >
                <span className="text-sm text-sky-300">
                  {r.tenant.fullName} · {r.unit.label} · {formatINR(r.total)}
                </span>
                <button
                  onClick={() => setReview(r.record.id)}
                  className={smallButton}
                >
                  Review
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Tenant list */}
      <section className={cardClass}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/5 p-4">
          <h2 className="font-semibold">
            {filter === "all" ? "All tenants" : statusLabel(filter)}{" "}
            <span className="font-normal text-zinc-500">
              ({visible.length})
            </span>
          </h2>
          <button
            onClick={() => setBulk(true)}
            disabled={unpaid.length === 0}
            className={primaryButton}
          >
            <WhatsAppIcon /> Remind all pending ({unpaid.length})
          </button>
        </div>
        {visible.length === 0 ? (
          <p className="p-6 text-center text-sm text-zinc-500">
            No tenants with this status.
          </p>
        ) : (
          <ul className="divide-y divide-white/5">
            {visible.map((r) => (
              <TenantRow
                key={r.record.id}
                row={r}
                owner={owner}
                onDetails={() => setDetail(r.record.id)}
                onReview={() => setReview(r.record.id)}
              />
            ))}
          </ul>
        )}
      </section>

      <section className={`${cardClass} p-5`}>
        <h2 className="mb-3 font-semibold">Last 6 months</h2>
        <TrendChart points={trend} />
      </section>

      {bulk && (
        <RemindAllModal
          rows={unpaid}
          owner={owner}
          onClose={() => setBulk(false)}
        />
      )}
      {detailRow && (
        <DetailsModal
          row={detailRow}
          owner={owner}
          data={data}
          onClose={() => setDetail(null)}
        />
      )}
      {reviewRow && (
        <ReviewModal
          row={reviewRow}
          owner={owner}
          onClose={() => setReview(null)}
        />
      )}
    </main>
  );
}

function SendLink({
  kind,
  row,
  owner,
  className,
  children,
  onSent,
}: {
  kind: MessageKind;
  row: DashboardRow;
  owner: Owner;
  className: string;
  children: React.ReactNode;
  onSent?: () => void;
}) {
  return (
    <a
      href={whatsAppLinkFor(kind, row, owner)}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
      onClick={() => {
        logMessage(row.tenant.id, row.record.id, kind);
        onSent?.();
      }}
    >
      {children}
    </a>
  );
}

function TenantRow({
  row,
  owner,
  onDetails,
  onReview,
}: {
  row: DashboardRow;
  owner: Owner;
  onDetails: () => void;
  onReview: () => void;
}) {
  const { record, tenant, unit, property, status, total, lastMessage } = row;
  return (
    <li className="flex flex-col gap-2.5 p-4 transition-colors duration-300 hover:bg-white/[0.03]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium">{tenant.fullName}</p>
          <p className="text-sm text-zinc-400">
            {property.name} · {unit.label}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <StatusBadge status={status} />
          <p className="text-sm font-medium">{formatINR(total)}</p>
        </div>
      </div>
      <p className="text-xs text-zinc-500">
        {status === "paid"
          ? `Paid ${formatDueDate(record.paidOn!)} by ${MODE_LABEL[record.mode ?? "upi"]}`
          : `Due ${formatDueDate(record.dueDate)}`}
        {lastMessage &&
          status !== "paid" &&
          ` · ${MESSAGE_LABEL[lastMessage.kind]} ${formatDueDate(lastMessage.sentAt.slice(0, 10))}`}
      </p>
      <div className="flex flex-wrap gap-2">
        {status === "claimed" && (
          <button
            onClick={onReview}
            className={`${smallButton} border-sky-400/40 bg-sky-400/10 text-sky-300`}
          >
            Review payment
          </button>
        )}
        {(status === "pending" || status === "overdue") && (
          <>
            <SendLink
              kind="reminder"
              row={row}
              owner={owner}
              className={smallButton}
            >
              <WhatsAppIcon /> Send reminder
            </SendLink>
            <SendLink
              kind="request"
              row={row}
              owner={owner}
              className={smallButton}
            >
              <WhatsAppIcon /> Send rent details
            </SendLink>
          </>
        )}
        {status === "paid" && (
          <SendLink
            kind="receipt"
            row={row}
            owner={owner}
            className={smallButton}
          >
            <WhatsAppIcon /> Send receipt
          </SendLink>
        )}
        <button onClick={onDetails} className={smallButton}>
          More
        </button>
      </div>
    </li>
  );
}

/** Steps through every unpaid tenant: one tap opens WhatsApp, then moves to the next. */
function RemindAllModal({
  rows,
  owner,
  onClose,
}: {
  rows: DashboardRow[];
  owner: Owner;
  onClose: () => void;
}) {
  const [queue] = useState(rows);
  const [i, setI] = useState(0);
  const [kind, setKind] = useState<"reminder" | "request">("reminder");
  const [sent, setSent] = useState(0);
  const row = queue[i];

  return (
    <Modal title="Remind all pending" onClose={onClose}>
      {row ? (
        <div className="flex flex-col gap-4">
          <div className={segmentTrack}>
            {(["reminder", "request"] as const).map((k) => (
              <button
                key={k}
                onClick={() => setKind(k)}
                className={kind === k ? segmentOn : segmentOff}
              >
                {k === "reminder" ? "Reminder" : "Rent details + UPI"}
              </button>
            ))}
          </div>
          <div>
            <p className="text-sm text-zinc-500">
              Tenant {i + 1} of {queue.length}
            </p>
            <p className="font-medium">
              {row.tenant.fullName} · {row.property.name} · {row.unit.label}
            </p>
          </div>
          <pre className="rounded-lg bg-white/5 p-3 font-sans text-sm whitespace-pre-wrap text-zinc-300 [overflow-wrap:anywhere]">
            {messageFor(kind, row, owner)}
          </pre>
          <div className="flex gap-2">
            <SendLink
              kind={kind}
              row={row}
              owner={owner}
              className={`${primaryButton} flex-1`}
              onSent={() => {
                setSent((n) => n + 1);
                setI((n) => n + 1);
              }}
            >
              <WhatsAppIcon /> Open WhatsApp
            </SendLink>
            <button
              onClick={() => setI((n) => n + 1)}
              className={secondaryButton}
            >
              Skip
            </button>
          </div>
          <p className="text-xs text-zinc-500">
            WhatsApp opens with the message ready. Tap Send there, then come
            back for the next tenant.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <p>
            Done. Opened WhatsApp for {sent} of {queue.length} tenants.
          </p>
          <button onClick={onClose} className={primaryButton}>
            Close
          </button>
        </div>
      )}
    </Modal>
  );
}

/** Tenant claimed they paid: owner checks the screenshot against their UPI app. */
function ReviewModal({
  row,
  owner,
  onClose,
}: {
  row: DashboardRow;
  owner: Owner;
  onClose: () => void;
}) {
  const [confirmed, setConfirmed] = useState(false);
  const { record } = row;

  if (confirmed) {
    return (
      <Modal title="Payment confirmed" onClose={onClose}>
        <p className="mb-4 text-zinc-300">
          {row.tenant.fullName}&apos;s rent is marked Paid. Send them a receipt
          on WhatsApp?
        </p>
        <div className="flex gap-2">
          <SendLink
            kind="receipt"
            row={row}
            owner={owner}
            className={`${primaryButton} flex-1`}
            onSent={onClose}
          >
            <WhatsAppIcon /> Send receipt
          </SendLink>
          <button onClick={onClose} className={secondaryButton}>
            Not now
          </button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title={`Review · ${row.tenant.fullName}`} onClose={onClose}>
      <p className="text-sm text-zinc-400">
        {row.property.name} · {row.unit.label} · {formatINR(row.total)} for{" "}
        {formatPeriod(record.period)}
      </p>
      {record.claimedAt && (
        <p className="text-xs text-zinc-500">
          Claimed {formatDueDate(record.claimedAt.slice(0, 10))}
        </p>
      )}
      {record.proof ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={record.proof}
          alt="Payment screenshot from tenant"
          className="my-4 max-h-[50dvh] w-full rounded-lg border border-white/10 object-contain"
        />
      ) : (
        <p className="my-4 text-sm text-zinc-500">No screenshot attached.</p>
      )}
      <p className="mb-4 text-sm text-zinc-300">
        Check your UPI app for {formatINR(row.total)} from {row.tenant.fullName}
        .
      </p>
      <div className="flex gap-2">
        <button
          onClick={() => {
            markPaid(record.id, "upi", today(), row.total);
            setConfirmed(true);
          }}
          className={`${primaryButton} flex-1`}
        >
          Confirm – mark Paid
        </button>
        <button
          onClick={() => {
            rejectClaim(record.id);
            onClose();
          }}
          className={`${secondaryButton} text-red-400`}
        >
          Not received
        </button>
      </div>
    </Modal>
  );
}

function DetailsModal({
  row,
  owner,
  data,
  onClose,
}: {
  row: DashboardRow;
  owner: Owner;
  data: NonNullable<ReturnType<typeof useDemo>>;
  onClose: () => void;
}) {
  const { record, tenant } = row;
  const [mode, setMode] = useState<PaymentMode>("cash");
  const [paidOn, setPaidOn] = useState(today());
  const [extra, setExtra] = useState(
    record.extraCharges ? String(record.extraCharges) : "",
  );
  const [note, setNote] = useState(record.extraNote ?? "");
  const history = data.messages
    .filter((m) => m.tenantId === tenant.id)
    .slice(-5)
    .reverse();
  const isPaid = record.status === "paid";

  function saveExtra(e: FormEvent) {
    e.preventDefault();
    setExtraCharges(record.id, Number(extra) || 0, note);
  }

  return (
    <Modal title={`${tenant.fullName} · ${row.unit.label}`} onClose={onClose}>
      <div className="flex flex-col gap-5">
        <div className="flex items-center justify-between text-sm">
          <span className="text-zinc-400">
            {formatPeriod(record.period)} · due {formatDueDate(record.dueDate)}
          </span>
          <StatusBadge status={row.status} />
        </div>

        <div className="rounded-lg bg-white/5 p-3 text-sm">
          <div className="flex justify-between">
            <span>Rent</span>
            <span>{formatINR(record.amount)}</span>
          </div>
          {record.extraCharges > 0 && (
            <div className="flex justify-between">
              <span>{record.extraNote || "Extra charges"}</span>
              <span>{formatINR(record.extraCharges)}</span>
            </div>
          )}
          <div className="mt-1 flex justify-between border-t border-white/10 pt-1 font-semibold">
            <span>Total</span>
            <span>{formatINR(row.total)}</span>
          </div>
        </div>

        {!isPaid && (
          <form onSubmit={saveExtra} className="flex flex-col gap-2">
            <p className="text-sm font-medium">Extra charges this month</p>
            <div className="grid grid-cols-[1fr_6rem_auto] gap-2">
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Electricity"
                className={inputClass}
              />
              <input
                inputMode="numeric"
                value={extra}
                onChange={(e) => setExtra(e.target.value.replace(/\D/g, ""))}
                placeholder="₹"
                className={inputClass}
              />
              <button className={secondaryButton}>Save</button>
            </div>
          </form>
        )}

        {!isPaid && (
          <div className="flex flex-col gap-3 rounded-lg border border-white/10 p-3">
            <p className="text-sm font-medium">Got paid another way?</p>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Paid by">
                <select
                  value={mode}
                  onChange={(e) => setMode(e.target.value as PaymentMode)}
                  className={inputClass}
                >
                  <option value="cash">Cash</option>
                  <option value="bank">Bank transfer</option>
                  <option value="upi">UPI</option>
                  <option value="other">Other</option>
                </select>
              </Field>
              <Field label="On">
                <input
                  type="date"
                  value={paidOn}
                  max={today()}
                  onChange={(e) => setPaidOn(e.target.value)}
                  className={inputClass}
                />
              </Field>
            </div>
            <button
              onClick={() => {
                markPaid(record.id, mode, paidOn, row.total);
                onClose();
              }}
              className={primaryButton}
            >
              Mark {formatINR(row.total)} as Paid
            </button>
          </div>
        )}

        <div>
          <p className="mb-1 text-sm font-medium">Messages</p>
          {history.length === 0 ? (
            <p className="text-sm text-zinc-500">None sent yet.</p>
          ) : (
            <ul className="text-sm text-zinc-400">
              {history.map((m) => (
                <li key={m.id}>
                  {MESSAGE_LABEL[m.kind]} ·{" "}
                  {formatDueDate(m.sentAt.slice(0, 10))}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <Link href={`/demo/d/${tenant.id}`} className={secondaryButton}>
            View tenant&apos;s page
          </Link>
          {isPaid && (
            <SendLink
              kind="receipt"
              row={row}
              owner={owner}
              className={secondaryButton}
            >
              <WhatsAppIcon /> Send receipt
            </SendLink>
          )}
        </div>
      </div>
    </Modal>
  );
}

function EmptyDashboard({
  hasProperties,
  owner,
}: {
  hasProperties: boolean;
  owner: Owner;
}) {
  return (
    <main className="mx-auto max-w-xl px-4 pt-10">
      <h1 className="text-2xl font-semibold">
        Welcome, {owner.fullName.split(" ")[0]}
      </h1>
      <p className="mt-1 text-zinc-400">
        {hasProperties
          ? "Add tenants to your units to start collecting rent."
          : "Add your building or PG to get started."}
      </p>
      <div className="mt-6 flex flex-col gap-3">
        <Link href="/demo/properties" className={primaryButton}>
          {hasProperties ? "Add tenants" : "Add your first property"}
        </Link>
        <button
          onClick={() => replaceData(buildSampleData(owner, today()))}
          className={secondaryButton}
        >
          Or load sample data for a quick tour
        </button>
        <p className="text-xs text-zinc-500">
          Sample data uses your own WhatsApp number for every tenant, so test
          messages come to you.
        </p>
      </div>
    </main>
  );
}
