"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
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
} from "@/components/demo/ui";
import { formatDueDate, formatINR, formatPeriod, formatPhone } from "@/lib/format";
import {
  addTenant,
  addUnits,
  deleteUnit,
  moveOutTenant,
  today,
  updateTenant,
} from "@/lib/owner/actions";
import { useOwner } from "@/lib/owner/context";
import type {
  OwnerData,
  Property,
  Tenant,
  Unit,
  UnitKind,
} from "@/lib/owner/types";
import { addMonths, bulkLabels, periodOf } from "@/lib/rent";
import { toWhatsAppNumber } from "@/lib/whatsapp";

const KIND_LABEL: Record<UnitKind, string> = {
  flat: "Flat",
  room: "Room",
  bed: "PG bed",
  shop: "Shop",
  other: "Other",
};

function ordinal(n: number) {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

function activeTenantOf(data: OwnerData, unitId: string): Tenant | undefined {
  return data.tenants.find((t) => t.unitId === unitId && t.status === "active");
}

export default function PropertyPage() {
  const { id } = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const { data } = useOwner();
  const property = data.properties.find((p) => p.id === id);
  const [addingUnits, setAddingUnits] = useState(() => searchParams.has("new"));
  const [addTenantTo, setAddTenantTo] = useState<Unit | null>(null);
  const [viewing, setViewing] = useState<Unit | null>(null);

  if (!property) {
    return (
      <main className="mx-auto max-w-3xl px-4 pt-6">
        <p>Property not found.</p>
        <Link href="/properties" className="text-brand-400 underline">
          Back to properties
        </Link>
      </main>
    );
  }

  const units = data.units.filter((u) => u.propertyId === property.id);
  const occupied = units.filter((u) => activeTenantOf(data, u.id)).length;

  return (
    <main className="mx-auto max-w-3xl px-4 pt-6">
      <Link href="/properties" className="text-sm text-zinc-400 hover:text-white">
        ← Properties
      </Link>
      <div className="mt-2 mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{property.name}</h1>
          <p className="text-sm text-zinc-500">
            {property.type === "pg" ? "PG" : "Building"}
            {property.address && ` · ${property.address}`}
          </p>
          <p className="mt-1 text-sm text-zinc-300">
            {occupied} of {units.length} occupied
          </p>
        </div>
        <button onClick={() => setAddingUnits(true)} className={primaryButton}>
          + Add units
        </button>
      </div>

      {units.length === 0 ? (
        <div className={`${cardClass} p-8 text-center`}>
          <p className="font-medium">No units yet</p>
          <p className="mt-1 text-sm text-zinc-400">
            Add flats, rooms or PG beds. You can add many at once, e.g. Rooms
            1–10.
          </p>
        </div>
      ) : (
        <ul className={`${cardClass} divide-y divide-white/5`}>
          {units.map((u) => {
            const t = activeTenantOf(data, u.id);
            return (
              <li key={u.id} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">
                    {u.label}{" "}
                    <span className="text-xs font-normal text-zinc-500">
                      {KIND_LABEL[u.kind]}
                    </span>
                  </p>
                  {t ? (
                    <p className="truncate text-sm text-zinc-400">
                      {t.fullName} · {formatINR(t.rent)} · due{" "}
                      {ordinal(t.dueDay)}
                    </p>
                  ) : (
                    <p className="text-sm text-zinc-500">
                      Vacant
                      {u.defaultRent ? ` · ${formatINR(u.defaultRent)}` : ""}
                    </p>
                  )}
                </div>
                {t ? (
                  <button onClick={() => setViewing(u)} className={smallButton}>
                    Tenant
                  </button>
                ) : (
                  <div className="flex gap-2">
                    <button
                      onClick={() => setAddTenantTo(u)}
                      className={smallButton}
                    >
                      + Add tenant
                    </button>
                    <button
                      onClick={() => setViewing(u)}
                      className={smallButton}
                      aria-label={`More about ${u.label}`}
                    >
                      ⋯
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {addingUnits && (
        <AddUnitsModal
          property={property}
          existing={units.map((u) => u.label)}
          onClose={() => setAddingUnits(false)}
        />
      )}
      {addTenantTo && (
        <AddTenantModal unit={addTenantTo} onClose={() => setAddTenantTo(null)} />
      )}
      {viewing && <UnitModal unit={viewing} onClose={() => setViewing(null)} />}
    </main>
  );
}

function AddUnitsModal({
  property,
  existing,
  onClose,
}: {
  property: Property;
  existing: string[];
  onClose: () => void;
}) {
  const { run } = useOwner();
  const isPg = property.type === "pg";
  const [mode, setMode] = useState<"bulk" | "single">("bulk");
  const [kind, setKind] = useState<UnitKind>(isPg ? "bed" : "flat");
  const [prefix, setPrefix] = useState(isPg ? "Bed " : "Flat ");
  const [from, setFrom] = useState("1");
  const [to, setTo] = useState("10");
  const [label, setLabel] = useState("");
  const [rent, setRent] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  let preview: string[] = [];
  let previewError = "";
  if (mode === "bulk") {
    try {
      preview = bulkLabels(prefix, Number(from), Number(to));
    } catch (e) {
      previewError = (e as Error).message;
    }
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    setError("");
    const labels = mode === "bulk" ? preview : [label.trim()];
    if (labels.length === 0 || !labels[0])
      return setError(previewError || "Enter a unit name.");
    setBusy(true);
    try {
      const result = await run((sb) =>
        addUnits(
          sb,
          property.id,
          existing,
          labels,
          kind,
          rent ? Number(rent) : null,
        ),
      );
      if (result.added === 0) {
        setBusy(false);
        return setError("Those units already exist.");
      }
      onClose();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <Modal title="Add units" onClose={onClose}>
      <form onSubmit={save} className="flex flex-col gap-4">
        <div className={segmentTrack}>
          {(["bulk", "single"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={mode === m ? segmentOn : segmentOff}
            >
              {m === "bulk" ? "Many at once" : "One unit"}
            </button>
          ))}
        </div>

        <Field label="Unit type">
          <select
            value={kind}
            onChange={(e) => setKind(e.target.value as UnitKind)}
            className={inputClass}
          >
            {Object.entries(KIND_LABEL).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Field>

        {mode === "bulk" ? (
          <>
            <div className="grid grid-cols-[1fr_5rem_5rem] gap-2">
              <Field label="Name starts with">
                <input
                  value={prefix}
                  onChange={(e) => setPrefix(e.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field label="From">
                <input
                  inputMode="numeric"
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field label="To">
                <input
                  inputMode="numeric"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                  className={inputClass}
                />
              </Field>
            </div>
            <p className="text-sm text-zinc-400">
              {previewError ||
                `Adds ${preview.length} units: ${preview.slice(0, 3).join(", ")}${preview.length > 3 ? ` … ${preview.at(-1)}` : ""}`}
            </p>
          </>
        ) : (
          <Field label="Unit name">
            <input
              required
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className={inputClass}
              placeholder={isPg ? "Room 4 – Bed A" : "Flat 3B"}
            />
          </Field>
        )}

        <Field
          label="Usual monthly rent (optional)"
          hint="Pre-fills the rent when you add a tenant"
        >
          <input
            inputMode="numeric"
            value={rent}
            onChange={(e) => setRent(e.target.value.replace(/\D/g, ""))}
            className={inputClass}
            placeholder="₹"
          />
        </Field>

        {error && <p className="text-sm text-red-400">{error}</p>}
        <button type="submit" disabled={busy} className={primaryButton}>
          {busy
            ? "Adding…"
            : mode === "bulk"
              ? `Add ${preview.length || ""} units`
              : "Add unit"}
        </button>
      </form>
    </Modal>
  );
}

/**
 * Which month RentEasy starts collecting. If this month's due day has passed,
 * the owner most likely collected it already, so suggest next month.
 */
function suggestedFirstMonth(dueDay: number, moveIn: string): string {
  const now = today();
  const thisMonth = periodOf(now);
  const moveInMonth = periodOf(moveIn);
  if (moveInMonth > thisMonth) return moveInMonth;
  return Number(now.slice(8, 10)) > dueDay ? addMonths(thisMonth, 1) : thisMonth;
}

function AddTenantModal({ unit, onClose }: { unit: Unit; onClose: () => void }) {
  const { run } = useOwner();
  const [form, setForm] = useState({
    fullName: "",
    phone: "",
    rent: unit.defaultRent ? String(unit.defaultRent) : "",
    dueDay: "5",
    deposit: "",
    moveIn: today(),
  });
  const [firstMonth, setFirstMonth] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set =
    (k: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setForm({ ...form, [k]: e.target.value });

  const thisMonth = periodOf(today());
  const nextMonth = addMonths(thisMonth, 1);
  const moveInMonth = periodOf(form.moveIn || today());
  const monthOptions = [...new Set([thisMonth, nextMonth, moveInMonth])]
    .filter((m) => m >= moveInMonth)
    .sort();
  const billingFrom =
    firstMonth && monthOptions.includes(firstMonth)
      ? firstMonth
      : suggestedFirstMonth(Number(form.dueDay), form.moveIn || today());

  async function save(e: FormEvent) {
    e.preventDefault();
    setError("");
    try {
      toWhatsAppNumber(form.phone);
    } catch {
      return setError("Enter a valid 10-digit WhatsApp number.");
    }
    const rent = Number(form.rent);
    if (!(rent > 0)) return setError("Enter the monthly rent.");
    setBusy(true);
    try {
      await run((sb) =>
        addTenant(sb, {
          unitId: unit.id,
          fullName: form.fullName.trim(),
          phone: form.phone.trim(),
          rent,
          dueDay: Number(form.dueDay),
          deposit: Number(form.deposit) || 0,
          moveIn: form.moveIn,
          billingFrom,
        }),
      );
      onClose();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <Modal title={`Add tenant · ${unit.label}`} onClose={onClose}>
      <form onSubmit={save} className="flex flex-col gap-4">
        <Field label="Full name">
          <input
            required
            autoFocus
            value={form.fullName}
            onChange={set("fullName")}
            className={inputClass}
          />
        </Field>
        <Field label="WhatsApp number" hint="Reminders and rent requests go here">
          <input
            required
            inputMode="tel"
            value={form.phone}
            onChange={set("phone")}
            className={inputClass}
            placeholder="98765 43210"
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Monthly rent">
            <input
              required
              inputMode="numeric"
              value={form.rent}
              onChange={(e) =>
                setForm({ ...form, rent: e.target.value.replace(/\D/g, "") })
              }
              className={inputClass}
              placeholder="₹"
            />
          </Field>
          <Field label="Rent due on">
            <select value={form.dueDay} onChange={set("dueDay")} className={inputClass}>
              {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
                <option key={d} value={d}>
                  {ordinal(d)} of month
                </option>
              ))}
            </select>
          </Field>
          <Field label="Deposit">
            <input
              inputMode="numeric"
              value={form.deposit}
              onChange={(e) =>
                setForm({ ...form, deposit: e.target.value.replace(/\D/g, "") })
              }
              className={inputClass}
              placeholder="₹"
            />
          </Field>
          <Field label="Move-in date">
            <input
              required
              type="date"
              value={form.moveIn}
              onChange={set("moveIn")}
              className={inputClass}
            />
          </Field>
        </div>
        <Field
          label="First rent to collect with RentEasy"
          hint="Already collected this month's rent? Choose next month."
        >
          <select
            value={billingFrom}
            onChange={(e) => setFirstMonth(e.target.value)}
            className={inputClass}
          >
            {monthOptions.map((m) => (
              <option key={m} value={m}>
                {formatPeriod(m)}
                {m === thisMonth
                  ? " (this month)"
                  : m === nextMonth
                    ? " (next month)"
                    : ""}
              </option>
            ))}
          </select>
        </Field>
        {error && <p className="text-sm text-red-400">{error}</p>}
        <button type="submit" disabled={busy} className={primaryButton}>
          {busy ? "Adding…" : "Add tenant"}
        </button>
      </form>
    </Modal>
  );
}

function UnitModal({ unit, onClose }: { unit: Unit; onClose: () => void }) {
  const { data, run } = useOwner();
  const tenant = activeTenantOf(data, unit.id);
  const past = data.tenants.filter(
    (t) => t.unitId === unit.id && t.status === "moved_out",
  );
  const [mode, setMode] = useState<"view" | "edit" | "moveOut">("view");
  const [moveOutDate, setMoveOutDate] = useState(today());
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function act(fn: Parameters<typeof run>[0]) {
    setBusy(true);
    setError("");
    try {
      await run(fn);
      onClose();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <Modal title={unit.label} onClose={onClose}>
      {tenant && mode === "edit" ? (
        <EditTenantForm
          tenant={tenant}
          onCancel={() => setMode("view")}
          onSaved={onClose}
        />
      ) : tenant ? (
        <TenantDetails tenant={tenant} />
      ) : (
        <p className="text-zinc-400">This unit is vacant.</p>
      )}

      {tenant && mode === "view" && (
        <div className="mt-5 flex flex-wrap gap-2">
          <a
            href={`/d/${tenant.duesToken}`}
            target="_blank"
            rel="noopener noreferrer"
            className={secondaryButton}
          >
            Tenant&apos;s dues page
          </a>
          <button onClick={() => setMode("edit")} className={secondaryButton}>
            Edit
          </button>
          <button
            onClick={() => setMode("moveOut")}
            className={`${secondaryButton} text-red-400`}
          >
            Move out
          </button>
        </div>
      )}

      {tenant && mode === "moveOut" && (
        <div className="mt-5 flex flex-col gap-3 rounded-lg bg-white/5 p-4">
          <p className="text-sm text-zinc-300">
            {tenant.fullName} moves out and {unit.label} becomes vacant. Their
            rent history is kept, and unpaid bills from that month on are
            removed.
          </p>
          <Field label="Move-out date">
            <input
              type="date"
              value={moveOutDate}
              min={tenant.moveIn}
              onChange={(e) => setMoveOutDate(e.target.value)}
              className={inputClass}
            />
          </Field>
          <div className="flex gap-2">
            <button
              disabled={busy}
              onClick={() =>
                act((sb) => moveOutTenant(sb, tenant.id, moveOutDate))
              }
              className={primaryButton}
            >
              Confirm move-out
            </button>
            <button onClick={() => setMode("view")} className={secondaryButton}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {past.length > 0 && (
        <div className="mt-6">
          <h3 className="mb-2 text-sm font-semibold text-zinc-300">
            Past tenants
          </h3>
          <ul className="flex flex-col gap-1 text-sm text-zinc-400">
            {past.map((t) => (
              <li key={t.id}>
                {t.fullName} · {formatDueDate(t.moveIn)} {t.moveIn.slice(0, 4)} –{" "}
                {t.moveOut && `${formatDueDate(t.moveOut)} ${t.moveOut.slice(0, 4)}`}
              </li>
            ))}
          </ul>
        </div>
      )}

      {!tenant && past.length === 0 && (
        <button
          disabled={busy}
          onClick={() => {
            if (confirm(`Delete ${unit.label}?`))
              void act((sb) => deleteUnit(sb, unit.id));
          }}
          className="mt-5 text-sm text-red-400 underline"
        >
          Delete this unit
        </button>
      )}
      {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
    </Modal>
  );
}

function EditTenantForm({
  tenant,
  onCancel,
  onSaved,
}: {
  tenant: Tenant;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { run } = useOwner();
  const [form, setForm] = useState({
    fullName: tenant.fullName,
    phone: formatPhone(tenant.phone),
    rent: String(tenant.rent),
    dueDay: String(tenant.dueDay),
    deposit: String(tenant.deposit || ""),
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(e: FormEvent) {
    e.preventDefault();
    setError("");
    try {
      toWhatsAppNumber(form.phone);
    } catch {
      return setError("Enter a valid 10-digit WhatsApp number.");
    }
    const rent = Number(form.rent);
    if (!(rent > 0)) return setError("Enter the monthly rent.");
    setBusy(true);
    try {
      await run((sb) =>
        updateTenant(sb, tenant.id, {
          fullName: form.fullName.trim(),
          phone: form.phone,
          rent,
          dueDay: Number(form.dueDay),
          deposit: Number(form.deposit) || 0,
        }),
      );
      onSaved();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-4">
      <Field label="Full name">
        <input
          required
          value={form.fullName}
          onChange={(e) => setForm({ ...form, fullName: e.target.value })}
          className={inputClass}
        />
      </Field>
      <Field label="WhatsApp number">
        <input
          required
          inputMode="tel"
          value={form.phone}
          onChange={(e) => setForm({ ...form, phone: e.target.value })}
          className={inputClass}
        />
      </Field>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Rent">
          <input
            required
            inputMode="numeric"
            value={form.rent}
            onChange={(e) =>
              setForm({ ...form, rent: e.target.value.replace(/\D/g, "") })
            }
            className={inputClass}
          />
        </Field>
        <Field label="Due on">
          <select
            value={form.dueDay}
            onChange={(e) => setForm({ ...form, dueDay: e.target.value })}
            className={inputClass}
          >
            {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
              <option key={d} value={d}>
                {ordinal(d)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Deposit">
          <input
            inputMode="numeric"
            value={form.deposit}
            onChange={(e) =>
              setForm({ ...form, deposit: e.target.value.replace(/\D/g, "") })
            }
            className={inputClass}
          />
        </Field>
      </div>
      <p className="text-xs text-zinc-500">
        A new rent or due day applies to bills that haven&apos;t been paid or
        claimed yet.
      </p>
      {error && <p className="text-sm text-red-400">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={busy} className={primaryButton}>
          {busy ? "Saving…" : "Save"}
        </button>
        <button type="button" onClick={onCancel} className={secondaryButton}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function TenantDetails({ tenant }: { tenant: Tenant }) {
  const rows: [string, string][] = [
    ["Name", tenant.fullName],
    ["WhatsApp", formatPhone(tenant.phone)],
    ["Rent", `${formatINR(tenant.rent)} / month`],
    ["Due", `${ordinal(tenant.dueDay)} of every month`],
    ["Deposit", formatINR(tenant.deposit)],
    ["Moved in", `${formatDueDate(tenant.moveIn)} ${tenant.moveIn.slice(0, 4)}`],
  ];
  if (tenant.billingFrom)
    rows.push(["Billing from", formatPeriod(tenant.billingFrom)]);
  return (
    <dl className="grid grid-cols-[6.5rem_1fr] gap-x-3 gap-y-2 text-sm">
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-zinc-500">{k}</dt>
          <dd className="font-medium">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
