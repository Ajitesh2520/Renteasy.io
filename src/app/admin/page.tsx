"use client";

/**
 * Super admin area. Shows owners with counts and money totals only, never
 * tenant names or numbers. Every admin database function needs a two-factor
 * (aal2) session, so this page first asks for an authenticator-app code.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  cardClass,
  Field,
  inputClass,
  Modal,
  primaryButton,
  secondaryButton,
  smallButton,
} from "@/components/demo/ui";
import { formatDueDate, formatINR } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";

type OwnerRow = {
  owner_id: string;
  full_name: string;
  email: string;
  phone: string | null;
  status: "active" | "suspended";
  plan: string;
  trial_ends_at: string | null;
  notes: string | null;
  joined_at: string;
  last_sign_in_at: string | null;
  properties: number;
  units: number;
  active_tenants: number;
  has_upi_id: boolean;
};

type PropertyRow = {
  property_id: string;
  name: string;
  type: "building" | "pg";
  units: number;
  active_tenants: number;
  occupancy_pct: number;
  expected: number;
  collected: number;
  paid_count: number;
  unpaid_count: number;
};

type ActionRow = {
  id: number;
  admin_email: string;
  action: string;
  owner_id: string | null;
  owner_name: string | null;
  details: Record<string, unknown>;
  created_at: string;
};

const day = (iso: string | null) =>
  iso ? `${formatDueDate(iso.slice(0, 10))} ${iso.slice(0, 4)}` : "—";

function Centered({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-dvh items-center justify-center px-4">
      <div className={`${cardClass} w-full max-w-sm p-6`}>{children}</div>
    </main>
  );
}

export default function AdminPage() {
  const sb = useMemo(() => createClient(), []);
  const [stage, setStage] = useState<
    "loading" | "denied" | "mfa" | "ready" | "error"
  >("loading");
  const [error, setError] = useState("");

  useEffect(() => {
    void (async () => {
      const { data, error } = await sb
        .rpc("current_account")
        .maybeSingle<{ is_super_admin: boolean; aal: string }>();
      if (error) {
        setError(error.message);
        return setStage("error");
      }
      if (!data?.is_super_admin) return setStage("denied");
      const aal = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
      setStage(aal.data?.currentLevel === "aal2" ? "ready" : "mfa");
    })();
  }, [sb]);

  if (stage === "loading")
    return <Centered><p className="text-center text-zinc-400">Loading…</p></Centered>;
  if (stage === "error")
    return <Centered><p className="text-red-400">{error}</p></Centered>;
  if (stage === "denied")
    return (
      <Centered>
        <p className="font-medium">Not available</p>
        <p className="mt-1 text-sm text-zinc-400">
          This area is for RentEasy admins.
        </p>
        <Link href="/dashboard" className={`${secondaryButton} mt-4 w-full`}>
          Back to dashboard
        </Link>
      </Centered>
    );
  if (stage === "mfa") return <TwoFactor sb={sb} onDone={() => setStage("ready")} />;
  return <AdminHome sb={sb} />;
}

/** First visit: scan a QR code into an authenticator app. Later visits: type the 6-digit code. */
function TwoFactor({ sb, onDone }: { sb: SupabaseClient; onDone: () => void }) {
  const [factorId, setFactorId] = useState<string | null>(null);
  const [enrol, setEnrol] = useState<{ qr: string; secret: string } | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    void (async () => {
      const { data, error } = await sb.auth.mfa.listFactors();
      if (error) return setError(error.message);
      const verified = data.totp[0];
      if (verified) return setFactorId(verified.id);
      // Clear any half-finished set-up, then start a fresh one.
      for (const f of data.all) {
        if (f.factor_type === "totp" && f.status === "unverified")
          await sb.auth.mfa.unenroll({ factorId: f.id });
      }
      const res = await sb.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "RentEasy admin",
      });
      if (res.error) return setError(res.error.message);
      setFactorId(res.data.id);
      setEnrol({ qr: res.data.totp.qr_code, secret: res.data.totp.secret });
    })();
  }, [sb]);

  async function verify(e: FormEvent) {
    e.preventDefault();
    if (!factorId) return;
    setBusy(true);
    setError("");
    const { error } = await sb.auth.mfa.challengeAndVerify({
      factorId,
      code: code.trim(),
    });
    setBusy(false);
    if (error) {
      setCode("");
      return setError("That code didn't work. Wait for a new one and try again.");
    }
    onDone();
  }

  return (
    <Centered>
      <h1 className="text-xl font-semibold">Admin two-factor login</h1>
      {enrol ? (
        <>
          <p className="mt-1 mb-4 text-sm text-zinc-400">
            One-time set-up: in Google Authenticator (or any authenticator app),
            tap <strong>+</strong> → <strong>Scan a QR code</strong>.
          </p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={enrol.qr}
            alt="Two-factor QR code"
            className="mx-auto h-48 w-48 rounded-xl bg-white p-2"
          />
          <p className="mt-3 text-center text-xs break-all text-zinc-500">
            Can&apos;t scan? Enter this key: {enrol.secret}
          </p>
        </>
      ) : factorId ? (
        <p className="mt-1 mb-4 text-sm text-zinc-400">
          Open your authenticator app and enter the 6-digit RentEasy code.
        </p>
      ) : (
        !error && <p className="mt-3 text-sm text-zinc-400">Loading…</p>
      )}
      {factorId && (
        <form onSubmit={verify} className="mt-4 flex flex-col gap-3">
          <input
            inputMode="numeric"
            autoComplete="one-time-code"
            required
            pattern="[0-9]{6}"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            className={`${inputClass} text-center text-2xl tracking-[0.4em]`}
            aria-label="6-digit code"
          />
          <button type="submit" disabled={busy} className={primaryButton}>
            {busy ? "Checking…" : enrol ? "Finish set-up" : "Continue"}
          </button>
        </form>
      )}
      {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
    </Centered>
  );
}

function AdminHome({ sb }: { sb: SupabaseClient }) {
  const [owners, setOwners] = useState<OwnerRow[] | null>(null);
  const [actions, setActions] = useState<ActionRow[]>([]);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [inviting, setInviting] = useState(false);

  const load = useCallback(async () => {
    const [o, a] = await Promise.all([
      sb.rpc("admin_owner_overview"),
      sb.rpc("admin_recent_actions", { p_limit: 30 }),
    ]);
    if (o.error || a.error) return setError((o.error ?? a.error)!.message);
    setOwners(o.data as OwnerRow[]);
    setActions(a.data as ActionRow[]);
    setError("");
  }, [sb]);

  useEffect(() => {
    void load();
  }, [load]);

  const totals = useMemo(() => {
    const list = owners ?? [];
    return {
      owners: list.length,
      active: list.filter((o) => o.status === "active").length,
      properties: list.reduce((n, o) => n + o.properties, 0),
      units: list.reduce((n, o) => n + o.units, 0),
      tenants: list.reduce((n, o) => n + o.active_tenants, 0),
    };
  }, [owners]);
  const openOwner = owners?.find((o) => o.owner_id === open) ?? null;

  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-4 px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-brand-400">RentEasy</p>
          <h1 className="text-2xl font-semibold">Admin</h1>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setInviting(true)} className={primaryButton}>
            + Invite owner
          </button>
          <Link href="/dashboard" className={secondaryButton}>
            My dashboard
          </Link>
        </div>
      </div>

      {error && <p className="text-sm text-red-400">{error}</p>}

      <section className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {(
          [
            ["Owners", totals.owners],
            ["Active", totals.active],
            ["Properties", totals.properties],
            ["Units", totals.units],
            ["Tenants", totals.tenants],
          ] as const
        ).map(([label, n]) => (
          <div key={label} className={`${cardClass} p-4`}>
            <p className="text-2xl font-bold">{owners ? n : "…"}</p>
            <p className="text-sm text-zinc-400">{label}</p>
          </div>
        ))}
      </section>

      <section className={cardClass}>
        <h2 className="border-b border-white/5 p-4 font-semibold">Owners</h2>
        {!owners ? (
          <p className="p-6 text-center text-sm text-zinc-500">Loading…</p>
        ) : owners.length === 0 ? (
          <p className="p-6 text-center text-sm text-zinc-500">
            No owners have signed up yet. Tap Invite owner to send them the link.
          </p>
        ) : (
          <ul className="divide-y divide-white/5">
            {owners.map((o) => (
              <li key={o.owner_id}>
                <button
                  onClick={() => setOpen(o.owner_id)}
                  className="flex w-full flex-wrap items-center justify-between gap-3 p-4 text-left hover:bg-white/[0.03]"
                >
                  <div className="min-w-0">
                    <p className="font-medium">
                      {o.full_name || "(no profile yet)"}{" "}
                      {o.status === "suspended" && (
                        <span className="ml-1 rounded-full bg-red-500/15 px-2 py-0.5 text-xs text-red-300">
                          Suspended
                        </span>
                      )}
                    </p>
                    <p className="truncate text-sm text-zinc-400">{o.email}</p>
                    <p className="text-xs text-zinc-500">
                      Joined {day(o.joined_at)} · last seen {day(o.last_sign_in_at)}
                      {!o.has_upi_id && " · no UPI ID yet"}
                    </p>
                  </div>
                  <p className="text-sm text-zinc-300">
                    {o.properties} prop · {o.units} units · {o.active_tenants} tenants
                  </p>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={cardClass}>
        <h2 className="border-b border-white/5 p-4 font-semibold">Recent admin actions</h2>
        {actions.length === 0 ? (
          <p className="p-4 text-sm text-zinc-500">None yet.</p>
        ) : (
          <ul className="divide-y divide-white/5 text-sm">
            {actions.map((a) => (
              <li key={a.id} className="flex justify-between gap-3 px-4 py-2">
                <span>
                  {a.action === "set_status"
                    ? `Set ${a.owner_name || "owner"} to ${String(a.details.status)}`
                    : a.action === "update_account"
                      ? `Updated ${a.owner_name || "owner"}'s account`
                      : `${a.action} · ${a.owner_name ?? ""}`}
                </span>
                <span className="shrink-0 text-zinc-500">{day(a.created_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {openOwner && (
        <OwnerModal
          sb={sb}
          owner={openOwner}
          onChanged={load}
          onClose={() => setOpen(null)}
        />
      )}
      {inviting && <InviteModal onClose={() => setInviting(false)} />}
    </main>
  );
}

function OwnerModal({
  sb,
  owner,
  onChanged,
  onClose,
}: {
  sb: SupabaseClient;
  owner: OwnerRow;
  onChanged: () => Promise<void>;
  onClose: () => void;
}) {
  const [props, setProps] = useState<PropertyRow[] | null>(null);
  const [plan, setPlan] = useState(owner.plan);
  const [trial, setTrial] = useState(owner.trial_ends_at ?? "");
  const [notes, setNotes] = useState(owner.notes ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    void sb
      .rpc("admin_owner_properties", { p_owner_id: owner.owner_id })
      .then(({ data, error }) =>
        error ? setError(error.message) : setProps(data as PropertyRow[]),
      );
  }, [sb, owner.owner_id]);

  async function call(fn: string, args: Record<string, unknown>) {
    setBusy(true);
    setError("");
    const { error } = await sb.rpc(fn, args);
    setBusy(false);
    if (error) {
      setError(error.message);
      return false;
    }
    await onChanged();
    return true;
  }

  async function saveAccount(e: FormEvent) {
    e.preventDefault();
    if (
      await call("admin_update_owner_account", {
        p_owner_id: owner.owner_id,
        p_plan: plan,
        p_trial_ends_at: trial || null,
        p_notes: notes,
      })
    )
      setSaved(true);
  }

  const suspended = owner.status === "suspended";

  return (
    <Modal title={owner.full_name || owner.email} onClose={onClose}>
      <div className="flex flex-col gap-5">
        <dl className="grid grid-cols-[6rem_1fr] gap-x-3 gap-y-1 text-sm">
          <dt className="text-zinc-500">Email</dt>
          <dd className="break-all">{owner.email}</dd>
          <dt className="text-zinc-500">Phone</dt>
          <dd>{owner.phone || "—"}</dd>
          <dt className="text-zinc-500">UPI ID set</dt>
          <dd>{owner.has_upi_id ? "Yes" : "Not yet"}</dd>
          <dt className="text-zinc-500">Joined</dt>
          <dd>{day(owner.joined_at)}</dd>
          <dt className="text-zinc-500">Last seen</dt>
          <dd>{day(owner.last_sign_in_at)}</dd>
        </dl>

        <div>
          <p className="mb-2 text-sm font-medium">Properties · this month</p>
          {!props ? (
            <p className="text-sm text-zinc-500">Loading…</p>
          ) : props.length === 0 ? (
            <p className="text-sm text-zinc-500">No properties yet.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {props.map((p) => (
                <li key={p.property_id} className="rounded-lg bg-white/5 p-3 text-sm">
                  <p className="font-medium">
                    {p.name}{" "}
                    <span className="text-xs text-zinc-500">
                      {p.type === "pg" ? "PG" : "Building"}
                    </span>
                  </p>
                  <p className="text-zinc-400">
                    {p.active_tenants}/{p.units} occupied ({p.occupancy_pct}%) ·{" "}
                    {formatINR(Number(p.collected))} of {formatINR(Number(p.expected))}{" "}
                    collected · {p.paid_count} paid, {p.unpaid_count} unpaid
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <form onSubmit={saveAccount} className="flex flex-col gap-3 rounded-lg border border-white/10 p-3">
          <p className="text-sm font-medium">Account</p>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Plan">
              <input
                value={plan}
                onChange={(e) => {
                  setPlan(e.target.value);
                  setSaved(false);
                }}
                className={inputClass}
              />
            </Field>
            <Field label="Trial ends">
              <input
                type="date"
                value={trial}
                onChange={(e) => {
                  setTrial(e.target.value);
                  setSaved(false);
                }}
                className={inputClass}
              />
            </Field>
          </div>
          <Field label="Private notes" hint="Only you see these">
            <textarea
              value={notes}
              rows={2}
              onChange={(e) => {
                setNotes(e.target.value);
                setSaved(false);
              }}
              className={inputClass}
            />
          </Field>
          <button disabled={busy} className={secondaryButton}>
            {saved ? "Saved ✓" : "Save account"}
          </button>
        </form>

        <button
          disabled={busy}
          onClick={() => {
            const msg = suspended
              ? `Turn ${owner.full_name || owner.email}'s account back on?`
              : `Suspend ${owner.full_name || owner.email}? They won't be able to see or change their data until you turn it back on.`;
            if (confirm(msg))
              void call("admin_set_owner_status", {
                p_owner_id: owner.owner_id,
                p_status: suspended ? "active" : "suspended",
              });
          }}
          className={`${secondaryButton} ${suspended ? "text-emerald-300" : "text-red-400"}`}
        >
          {suspended ? "Reactivate account" : "Suspend account"}
        </button>
        {error && <p className="text-sm text-red-400">{error}</p>}
      </div>
    </Modal>
  );
}

/** Owners sign themselves up, so an invite is just the link plus how to start. */
function InviteModal({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState("");
  const [copied, setCopied] = useState(false);
  const url = typeof window === "undefined" ? "" : window.location.origin;
  const message = [
    `Hi${name.trim() ? ` ${name.trim()}` : ""}, here's RentEasy to collect rent on WhatsApp and UPI. It's free.`,
    ``,
    `👉 ${url}`,
    ``,
    `1. Tap Owner login, enter your email and type the 6-digit code you get (check spam).`,
    `2. Add your name, WhatsApp number and UPI ID. Tenants pay straight to you.`,
    `3. Properties → Add property → add your flats or rooms.`,
    `4. Add a tenant to each unit. Keep "First rent to collect" as next month if this month is already collected.`,
    `5. On the Dashboard, tap Remind all pending.`,
  ].join("\n");

  return (
    <Modal title="Invite an owner" onClose={onClose}>
      <div className="flex flex-col gap-4">
        <Field label="Their name (optional)">
          <input value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
        </Field>
        <pre className="rounded-lg bg-white/5 p-3 font-sans text-sm whitespace-pre-wrap text-zinc-300 [overflow-wrap:anywhere]">
          {message}
        </pre>
        <div className="flex gap-2">
          <a
            href={`https://wa.me/?text=${encodeURIComponent(message)}`}
            target="_blank"
            rel="noopener noreferrer"
            className={`${primaryButton} flex-1`}
          >
            Share on WhatsApp
          </a>
          <button
            onClick={() =>
              void navigator.clipboard.writeText(message).then(() => setCopied(true))
            }
            className={smallButton}
          >
            {copied ? "Copied ✓" : "Copy"}
          </button>
        </div>
        <p className="text-xs text-zinc-500">
          They appear in the Owners list as soon as they sign in for the first time.
        </p>
      </div>
    </Modal>
  );
}
