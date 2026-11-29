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
import { formatDueDate, formatINR } from "@/lib/format";
import {
  activeTenantOf,
  addTenant,
  addUnits,
  deleteUnit,
  moveOutTenant,
  today,
  useDemo,
  type Property,
  type Tenant,
  type Unit,
  type UnitKind,
} from "@/lib/demo/store";
import { bulkLabels } from "@/lib/rent";
import { toWhatsAppNumber } from "@/lib/whatsapp";

const KIND_LABEL: Record<UnitKind, string> = {
  flat: "Flat",
  room: "Room",
  bed: "PG bed",
  shop: "Shop",
};

function ordinal(n: number) {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

export default function PropertyPage() {
  const { id } = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const data = useDemo()!;
  const property = data.properties.find((p) => p.id === id);
  const [addingUnits, setAddingUnits] = useState(() => searchParams.has("new"));
  const [addTenantTo, setAddTenantTo] = useState<Unit | null>(null);
  const [viewing, setViewing] = useState<Unit | null>(null);

  if (!property) {
    return (
      <main className="mx-auto max-w-3xl px-4 pt-6">
        <p>Property not found.</p>
        <Link href="/demo/properties" className="text-brand-400 underline">
          Back to properties
        </Link>
      </main>
    );
  }

  const units = data.units.filter((u) => u.propertyId === property.id);
  const occupied = units.filter((u) => activeTenantOf(data, u.id)).length;

  return (
    <main className="mx-auto max-w-3xl px-4 pt-6">
      <Link
        href="/demo/properties"
        className="text-sm text-zinc-400 hover:text-white"
      >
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
                  <button
                    onClick={() => setAddTenantTo(u)}
                    className={smallButton}
                  >
                    + Add tenant
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {addingUnits && (
        <AddUnitsModal
          property={property}
          onClose={() => setAddingUnits(false)}
        />
      )}
      {addTenantTo && (
        <AddTenantModal
          unit={addTenantTo}
          onClose={() => setAddTenantTo(null)}
        />
      )}
      {viewing && (
        <TenantModal unit={viewing} onClose={() => setViewing(null)} />
      )}
    </main>
  );
}

function AddUnitsModal({
  property,
  onClose,
}: {
  property: Property;
  onClose: () => void;
}) {
  const isPg = property.type === "pg";
  const [mode, setMode] = useState<"bulk" | "single">("bulk");
  const [kind, setKind] = useState<UnitKind>(isPg ? "bed" : "flat");
  const [prefix, setPrefix] = useState(isPg ? "Bed " : "Flat ");
  const [from, setFrom] = useState("1");
  const [to, setTo] = useState("10");
  const [label, setLabel] = useState("");
  const [rent, setRent] = useState("");
  const [error, setError] = useState("");

  let preview: string[] = [];
  let previewError = "";
  if (mode === "bulk") {
    try {
      preview = bulkLabels(prefix, Number(from), Number(to));
    } catch (e) {
      previewError = (e as Error).message;
    }
  }

  function save(e: FormEvent) {
    e.preventDefault();
    const labels = mode === "bulk" ? preview : [label.trim()];
    if (labels.length === 0 || !labels[0])
      return setError(previewError || "Enter a unit name.");
    const result = addUnits(
      property.id,
      labels,
      kind,
      rent ? Number(rent) : null,
    );
    if (result.added === 0) return setError("Those units already exist.");
    onClose();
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
        <button type="submit" className={primaryButton}>
          {mode === "bulk" ? `Add ${preview.length || ""} units` : "Add unit"}
        </button>
      </form>
    </Modal>
  );
}

function AddTenantModal({
  unit,
  onClose,
}: {
  unit: Unit;
  onClose: () => void;
}) {
  const [form, setForm] = useState({
    fullName: "",
    phone: "",
    rent: unit.defaultRent ? String(unit.defaultRent) : "",
    dueDay: "5",
    deposit: "",
    moveIn: today(),
  });
  const [error, setError] = useState("");
  const set =
    (k: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setForm({ ...form, [k]: e.target.value });

  function save(e: FormEvent) {
    e.preventDefault();
    setError("");
    try {
      toWhatsAppNumber(form.phone);
    } catch {
      return setError("Enter a valid 10-digit WhatsApp number.");
    }
    const rent = Number(form.rent);
    if (!(rent > 0)) return setError("Enter the monthly rent.");
    try {
      addTenant({
        unitId: unit.id,
        fullName: form.fullName.trim(),
        phone: form.phone.trim(),
        rent,
        dueDay: Number(form.dueDay),
        deposit: Number(form.deposit) || 0,
        moveIn: form.moveIn,
      });
      onClose();
    } catch (err) {
      setError((err as Error).message);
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
        <Field
          label="WhatsApp number"
          hint="Reminders and rent requests go here"
        >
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
              onChange={set("rent")}
              className={inputClass}
              placeholder="₹"
            />
          </Field>
          <Field label="Rent due on">
            <select
              value={form.dueDay}
              onChange={set("dueDay")}
              className={inputClass}
            >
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
              onChange={set("deposit")}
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
        {error && <p className="text-sm text-red-400">{error}</p>}
        <button type="submit" className={primaryButton}>
          Add tenant
        </button>
      </form>
    </Modal>
  );
}

function TenantModal({ unit, onClose }: { unit: Unit; onClose: () => void }) {
  const data = useDemo()!;
  const tenant = activeTenantOf(data, unit.id);
  const past = data.tenants.filter(
    (t) => t.unitId === unit.id && t.status === "moved_out",
  );
  const [movingOut, setMovingOut] = useState(false);
  const [moveOutDate, setMoveOutDate] = useState(today());

  function canDeleteUnit() {
    return !data.tenants.some((t) => t.unitId === unit.id);
  }

  return (
    <Modal title={unit.label} onClose={onClose}>
      {tenant ? (
        <TenantDetails tenant={tenant} />
      ) : (
        <p className="text-zinc-400">This unit is vacant.</p>
      )}

      {tenant && !movingOut && (
        <div className="mt-5 flex flex-wrap gap-2">
          <Link href={`/demo/d/${tenant.id}`} className={secondaryButton}>
            Tenant&apos;s dues page
          </Link>
          <button
            onClick={() => setMovingOut(true)}
            className={`${secondaryButton} text-red-400`}
          >
            Move out
          </button>
        </div>
      )}

      {tenant && movingOut && (
        <div className="mt-5 flex flex-col gap-3 rounded-lg bg-white/5 p-4">
          <p className="text-sm text-zinc-300">
            {tenant.fullName} moves out and {unit.label} becomes vacant. Their
            rent history is kept.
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
              onClick={() => {
                moveOutTenant(tenant.id, moveOutDate);
                onClose();
              }}
              className={primaryButton}
            >
              Confirm move-out
            </button>
            <button
              onClick={() => setMovingOut(false)}
              className={secondaryButton}
            >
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
                {t.fullName} · {formatDueDate(t.moveIn)} {t.moveIn.slice(0, 4)}{" "}
                –{" "}
                {t.moveOut &&
                  `${formatDueDate(t.moveOut)} ${t.moveOut.slice(0, 4)}`}
              </li>
            ))}
          </ul>
        </div>
      )}

      {!tenant && canDeleteUnit() && (
        <button
          onClick={() => {
            deleteUnit(unit.id);
            onClose();
          }}
          className="mt-5 text-sm text-red-400 underline"
        >
          Delete this unit
        </button>
      )}
    </Modal>
  );
}

function TenantDetails({ tenant }: { tenant: Tenant }) {
  const rows: [string, string][] = [
    ["Name", tenant.fullName],
    ["WhatsApp", tenant.phone],
    ["Rent", `${formatINR(tenant.rent)} / month`],
    ["Due", `${ordinal(tenant.dueDay)} of every month`],
    ["Deposit", formatINR(tenant.deposit)],
    [
      "Moved in",
      `${formatDueDate(tenant.moveIn)} ${tenant.moveIn.slice(0, 4)}`,
    ],
  ];
  return (
    <dl className="grid grid-cols-[6rem_1fr] gap-x-3 gap-y-2 text-sm">
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-zinc-500">{k}</dt>
          <dd className="font-medium">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
