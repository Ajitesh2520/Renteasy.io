/**
 * Demo-mode data store. Keeps everything in this browser's localStorage so the app can be
 * tried and pitched before a Supabase project exists. Mirrors the Supabase tables
 * (owners, properties, units, tenants, rent_records, message_logs) and their rules.
 *
 * Browser-only: import it from client components.
 */
import { useSyncExternalStore } from "react";
import {
  dueDateFor,
  periodEnd,
  periodOf,
  toISODate,
  type PaymentMode,
  type RentRecord,
  type RentStatus,
} from "@/lib/rent";

export type Owner = {
  fullName: string;
  phone: string;
  upiId: string;
  payeeName: string;
};

export type PropertyType = "building" | "pg";
export type Property = {
  id: string;
  name: string;
  address: string;
  type: PropertyType;
};

export type UnitKind = "flat" | "room" | "bed" | "shop";
export type Unit = {
  id: string;
  propertyId: string;
  label: string;
  kind: UnitKind;
  defaultRent: number | null;
};

export type Tenant = {
  id: string;
  unitId: string;
  fullName: string;
  phone: string;
  rent: number;
  dueDay: number;
  deposit: number;
  moveIn: string;
  moveOut: string | null;
  status: "active" | "moved_out";
};

export type MessageKind = "reminder" | "request" | "receipt";
export type MessageLog = {
  id: string;
  tenantId: string;
  recordId: string | null;
  kind: MessageKind;
  sentAt: string;
};

export type DemoState = {
  version: 1;
  /** Email the owner signed in with; null when signed out. */
  email: string | null;
  owner: Owner | null;
  properties: Property[];
  units: Unit[];
  tenants: Tenant[];
  records: RentRecord[];
  messages: MessageLog[];
};

const KEY = "renteasy-demo-v1";

export function emptyState(): DemoState {
  return {
    version: 1,
    email: null,
    owner: null,
    properties: [],
    units: [],
    tenants: [],
    records: [],
    messages: [],
  };
}

/** Random URL-safe id. Uses getRandomValues, which (unlike randomUUID) also works over plain http on a LAN. */
export function newId(): string {
  const bytes = new Uint8Array(18);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

export function today(): string {
  return toISODate(new Date());
}

// ---------- store plumbing ----------

let state: DemoState | null = null;
const listeners = new Set<() => void>();

function read(): DemoState {
  if (state) return state;
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as DemoState) : null;
    state = parsed?.version === 1 ? parsed : emptyState();
  } catch {
    state = emptyState();
  }
  return state;
}

function write(next: DemoState) {
  state = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    throw new Error(
      "This browser's storage is full. Use smaller screenshots or reset the demo.",
    );
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Keep tabs in sync, e.g. the tenant page open in one tab and the dashboard in another.
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    state = null;
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** Current demo data, or null while the page is still loading on the server. */
export function useDemo(): DemoState | null {
  return useSyncExternalStore(subscribe, read, () => null);
}

function update(fn: (s: DemoState) => DemoState) {
  write(fn(read()));
}

// ---------- owner ----------

export function signIn(email: string) {
  update((s) => ({ ...s, email: email.trim().toLowerCase() }));
}

export function signOut() {
  update((s) => ({ ...s, email: null }));
}

export function resetDemo() {
  write(emptyState());
}

export function saveProfile(owner: Owner) {
  update((s) => ({ ...s, owner }));
}

/** Replaces all properties, tenants and rent history with the given data. */
export function replaceData(
  data: Pick<
    DemoState,
    "properties" | "units" | "tenants" | "records" | "messages"
  >,
) {
  update((s) => ({ ...s, ...data }));
}

// ---------- properties and units ----------

export function addProperty(p: Omit<Property, "id">): string {
  const id = newId();
  update((s) => ({ ...s, properties: [...s.properties, { ...p, id }] }));
  return id;
}

/** Adds units, skipping labels the property already has. Returns how many were added. */
export function addUnits(
  propertyId: string,
  labels: string[],
  kind: UnitKind,
  defaultRent: number | null,
): { added: number; skipped: string[] } {
  const s = read();
  const existing = new Set(
    s.units
      .filter((u) => u.propertyId === propertyId)
      .map((u) => u.label.toLowerCase()),
  );
  const skipped: string[] = [];
  const fresh: Unit[] = [];
  for (const label of labels) {
    const key = label.toLowerCase();
    if (!label.trim() || existing.has(key)) {
      skipped.push(label);
      continue;
    }
    existing.add(key);
    fresh.push({
      id: newId(),
      propertyId,
      label: label.trim(),
      kind,
      defaultRent,
    });
  }
  write({ ...s, units: [...s.units, ...fresh] });
  return { added: fresh.length, skipped };
}

export function deleteUnit(unitId: string) {
  update((s) => {
    if (s.tenants.some((t) => t.unitId === unitId)) {
      throw new Error("This unit has tenant history, so it can't be deleted.");
    }
    return { ...s, units: s.units.filter((u) => u.id !== unitId) };
  });
}

// ---------- tenants ----------

export function activeTenantOf(
  s: DemoState,
  unitId: string,
): Tenant | undefined {
  return s.tenants.find((t) => t.unitId === unitId && t.status === "active");
}

export function addTenant(
  t: Omit<Tenant, "id" | "status" | "moveOut">,
): string {
  const s = read();
  if (activeTenantOf(s, t.unitId))
    throw new Error("This unit already has an active tenant.");
  const id = newId();
  write({
    ...s,
    tenants: [...s.tenants, { ...t, id, status: "active", moveOut: null }],
  });
  ensureMonthRecords(today());
  return id;
}

/** Ends the tenancy: the unit becomes vacant and the tenant's history is kept. */
export function moveOutTenant(tenantId: string, date: string) {
  update((s) => ({
    ...s,
    tenants: s.tenants.map((t) =>
      t.id === tenantId
        ? { ...t, status: "moved_out" as const, moveOut: date }
        : t,
    ),
    // Drop this month's bill if nothing was paid or claimed on it yet.
    records: s.records.filter(
      (r) =>
        !(
          r.tenantId === tenantId &&
          r.period === periodOf(date) &&
          (r.status === "pending" ||
            r.status === "reminded" ||
            r.status === "requested")
        ),
    ),
  }));
}

// ---------- rent cycle ----------

/**
 * Creates this month's rent entry for every active tenant who doesn't have one yet,
 * like generate_rent_records() in the database. Safe to call on every dashboard load.
 */
export function ensureMonthRecords(onDate: string) {
  const s = read();
  const period = periodOf(onDate);
  const end = periodEnd(period);
  const have = new Set(
    s.records.filter((r) => r.period === period).map((r) => r.tenantId),
  );
  const fresh: RentRecord[] = s.tenants
    .filter((t) => t.status === "active" && t.moveIn <= end && !have.has(t.id))
    .map((t) => ({
      id: newId(),
      tenantId: t.id,
      period,
      dueDate: dueDateFor(period, t.dueDay),
      amount: t.rent,
      extraCharges: 0,
      extraNote: null,
      status: "pending",
      paidOn: null,
      paidAmount: null,
      mode: null,
      proof: null,
      claimedAt: null,
    }));
  if (fresh.length > 0) write({ ...s, records: [...s.records, ...fresh] });
}

function patchRecord(recordId: string, fn: (r: RentRecord) => RentRecord) {
  update((s) => ({
    ...s,
    records: s.records.map((r) => (r.id === recordId ? fn(r) : r)),
  }));
}

const NEXT_STATUS: Record<MessageKind, RentStatus | null> = {
  reminder: "reminded",
  request: "requested",
  receipt: null,
};
const ORDER: RentStatus[] = [
  "pending",
  "reminded",
  "requested",
  "claimed",
  "paid",
];

/** Records that a WhatsApp message was opened, and moves the status forward (never back). */
export function logMessage(
  tenantId: string,
  recordId: string | null,
  kind: MessageKind,
) {
  update((s) => {
    const target = NEXT_STATUS[kind];
    return {
      ...s,
      messages: [
        ...s.messages,
        {
          id: newId(),
          tenantId,
          recordId,
          kind,
          sentAt: new Date().toISOString(),
        },
      ],
      records: s.records.map((r) =>
        r.id === recordId &&
        target &&
        ORDER.indexOf(r.status) < ORDER.indexOf(target)
          ? { ...r, status: target }
          : r,
      ),
    };
  });
}

export function setExtraCharges(
  recordId: string,
  amount: number,
  note: string,
) {
  patchRecord(recordId, (r) => ({
    ...r,
    extraCharges: amount,
    extraNote: note.trim() || null,
  }));
}

/** Tenant tapped "I've paid" and uploaded a screenshot. */
export function claimPaid(recordId: string, proof: string) {
  patchRecord(recordId, (r) =>
    r.status === "paid"
      ? r
      : { ...r, status: "claimed", proof, claimedAt: new Date().toISOString() },
  );
}

/** Owner confirmed the money arrived, or recorded a cash / bank payment. */
export function markPaid(
  recordId: string,
  mode: PaymentMode,
  paidOn: string,
  amount: number,
) {
  patchRecord(recordId, (r) => ({
    ...r,
    status: "paid",
    mode,
    paidOn,
    paidAmount: amount,
  }));
}

/** Owner couldn't find the payment: back to Requested so the tenant can try again. */
export function rejectClaim(recordId: string) {
  patchRecord(recordId, (r) => ({
    ...r,
    status: "requested",
    proof: null,
    claimedAt: null,
  }));
}

// ---------- lookups ----------

export type TenantDetails = {
  tenant: Tenant;
  unit: Unit;
  property: Property;
};

export function tenantDetails(
  s: DemoState,
  tenantId: string,
): TenantDetails | null {
  const tenant = s.tenants.find((t) => t.id === tenantId);
  const unit = tenant && s.units.find((u) => u.id === tenant.unitId);
  const property = unit && s.properties.find((p) => p.id === unit.propertyId);
  return tenant && unit && property ? { tenant, unit, property } : null;
}

/** The record a tenant's dues page shows: the latest unpaid one, else the latest. */
export function duesRecord(s: DemoState, tenantId: string): RentRecord | null {
  const mine = s.records
    .filter((r) => r.tenantId === tenantId)
    .sort((a, b) => b.period.localeCompare(a.period));
  return mine.find((r) => r.status !== "paid") ?? mine[0] ?? null;
}

export function duesUrl(tenantId: string): string {
  return `${window.location.origin}/demo/d/${tenantId}`;
}
