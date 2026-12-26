/**
 * Everything the owner screens read from and write to Supabase.
 * Runs in the browser as the signed-in owner, so row-level security limits
 * every query to the owner's own rows.
 */
import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import {
  addMonths,
  dueDateFor,
  periodOf,
  toISODate,
  type PaymentMode,
  type RentRecord,
  type RentStatus,
} from "@/lib/rent";
import { toWhatsAppNumber } from "@/lib/whatsapp";
import type {
  MessageKind,
  Owner,
  OwnerData,
  Property,
  Tenant,
  UnitKind,
} from "./types";

type SB = SupabaseClient;

export function today(): string {
  return toISODate(new Date());
}

/** Turns database errors into messages an owner can act on. */
function friendly(e: PostgrestError): Error {
  const text = `${e.message} ${e.details ?? ""}`;
  if (e.code === "23505" && text.includes("tenants_one_active_per_unit"))
    return new Error("This unit already has an active tenant.");
  if (e.code === "23505" && text.includes("units_property_id_label"))
    return new Error("A unit with that name already exists here.");
  if (e.code === "23503")
    return new Error("This has rent history linked to it, so it can't be deleted.");
  if (e.code === "23514") return new Error("Some details aren't valid. Check and try again.");
  if (e.code === "42501") return new Error("You don't have access to do that.");
  return new Error(e.message || "Something went wrong. Try again.");
}

/** Throws on error; otherwise returns the data (null only where a query allows "no row"). */
function ok<T>(res: { data: T | null; error: PostgrestError | null }): T {
  if (res.error) throw friendly(res.error);
  return res.data as T;
}

// ---------- loading ----------

type RecordRow = {
  id: string;
  tenant_id: string;
  period: string;
  due_date: string;
  amount_due: number;
  extra_charges: number;
  extra_note: string | null;
  status: RentStatus;
  paid_amount: number | null;
  paid_on: string | null;
  payment_mode: PaymentMode | null;
  proof_path: string | null;
  claimed_at: string | null;
};

function toRecord(r: RecordRow): RentRecord {
  return {
    id: r.id,
    tenantId: r.tenant_id,
    period: r.period,
    dueDate: r.due_date,
    amount: Number(r.amount_due),
    extraCharges: Number(r.extra_charges ?? 0),
    extraNote: r.extra_note,
    status: r.status,
    paidAmount: r.paid_amount === null ? null : Number(r.paid_amount),
    paidOn: r.paid_on,
    mode: r.payment_mode,
    proof: r.proof_path,
    claimedAt: r.claimed_at,
  };
}

const byLabel = (a: { label: string }, b: { label: string }) =>
  a.label.localeCompare(b.label, undefined, { numeric: true });

/** Loads all of the owner's data. Creates this month's rent entries first. */
export async function loadOwnerData(sb: SB): Promise<OwnerData | null> {
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user) return null;

  const period = periodOf(today());
  const since = addMonths(period, -6);

  const account = ok(
    await sb
      .rpc("current_account")
      .maybeSingle<{ is_super_admin: boolean; status: "active" | "suspended" }>(),
  );
  const suspended = account?.status === "suspended";

  const ownerRow = ok(
    await sb
      .from("owners")
      .select("full_name, phone, upi_id, upi_payee_name")
      .eq("id", user.id)
      .maybeSingle<{
        full_name: string;
        phone: string | null;
        upi_id: string | null;
        upi_payee_name: string | null;
      }>(),
  );
  const owner: Owner | null =
    ownerRow && ownerRow.upi_id && ownerRow.full_name
      ? {
          fullName: ownerRow.full_name,
          phone: ownerRow.phone ?? "",
          upiId: ownerRow.upi_id,
          payeeName: ownerRow.upi_payee_name || ownerRow.full_name,
        }
      : null;

  if (owner && !suspended) await ensureRecords(sb, period);

  const [properties, units, tenants, records, messages] = await Promise.all([
    sb.from("properties").select("id, name, address, type").order("created_at"),
    sb.from("units").select("id, property_id, label, kind, default_rent"),
    sb
      .from("tenants")
      .select(
        "id, unit_id, full_name, phone, rent_amount, due_day, deposit, move_in_date, move_out_date, status, dues_token, billing_from",
      )
      .order("created_at"),
    sb
      .from("rent_records")
      .select(
        "id, tenant_id, period, due_date, amount_due, extra_charges, extra_note, status, paid_amount, paid_on, payment_mode, proof_path, claimed_at",
      )
      .gte("period", since),
    sb
      .from("message_logs")
      .select("id, tenant_id, rent_record_id, kind, sent_at")
      .gte("sent_at", since)
      .order("sent_at", { ascending: false })
      .limit(1000),
  ]);

  return {
    userId: user.id,
    email: user.email ?? "",
    owner,
    suspended,
    isAdmin: account?.is_super_admin === true,
    properties: ok(properties).map((p) => ({
      id: p.id,
      name: p.name,
      address: p.address ?? "",
      type: p.type,
    })),
    units: ok(units)
      .map((u) => ({
        id: u.id,
        propertyId: u.property_id,
        label: u.label,
        kind: u.kind,
        defaultRent: u.default_rent === null ? null : Number(u.default_rent),
      }))
      .sort(byLabel),
    tenants: ok(tenants).map((t) => ({
      id: t.id,
      unitId: t.unit_id,
      fullName: t.full_name,
      phone: t.phone,
      rent: Number(t.rent_amount),
      dueDay: t.due_day,
      deposit: Number(t.deposit),
      moveIn: t.move_in_date,
      moveOut: t.move_out_date,
      status: t.status,
      duesToken: t.dues_token,
      billingFrom: t.billing_from,
    })),
    records: (ok(records) as RecordRow[]).map(toRecord),
    messages: ok(messages)
      .map((m) => ({
        id: m.id,
        tenantId: m.tenant_id,
        recordId: m.rent_record_id,
        kind: m.kind,
        sentAt: m.sent_at,
      }))
      .reverse(),
  };
}

// ---------- profile ----------

export async function saveProfile(sb: SB, userId: string, o: Owner) {
  ok(
    await sb
      .from("owners")
      .update({
        full_name: o.fullName,
        phone: o.phone,
        upi_id: o.upiId,
        upi_payee_name: o.payeeName,
      })
      .eq("id", userId),
  );
}

// ---------- properties and units ----------

export async function addProperty(
  sb: SB,
  p: Omit<Property, "id">,
): Promise<string> {
  const row = ok(
    await sb
      .from("properties")
      .insert({ name: p.name, address: p.address || null, type: p.type })
      .select("id")
      .single<{ id: string }>(),
  );
  return row.id;
}

/** Adds units, skipping labels the property already has. */
export async function addUnits(
  sb: SB,
  propertyId: string,
  existingLabels: string[],
  labels: string[],
  kind: UnitKind,
  defaultRent: number | null,
): Promise<{ added: number; skipped: string[] }> {
  const existing = new Set(existingLabels.map((l) => l.toLowerCase()));
  const skipped: string[] = [];
  const fresh: string[] = [];
  for (const raw of labels) {
    const label = raw.trim();
    if (!label || existing.has(label.toLowerCase())) {
      skipped.push(raw);
      continue;
    }
    existing.add(label.toLowerCase());
    fresh.push(label);
  }
  if (fresh.length > 0) {
    ok(
      await sb.from("units").insert(
        fresh.map((label) => ({
          property_id: propertyId,
          label,
          kind,
          default_rent: defaultRent,
        })),
      ),
    );
  }
  return { added: fresh.length, skipped };
}

export async function deleteUnit(sb: SB, unitId: string) {
  ok(await sb.from("units").delete().eq("id", unitId));
}

// ---------- tenants ----------

export type NewTenant = Omit<
  Tenant,
  "id" | "status" | "moveOut" | "duesToken" | "billingFrom"
> & { billingFrom: string };

export async function addTenant(sb: SB, t: NewTenant) {
  ok(
    await sb.from("tenants").insert({
      unit_id: t.unitId,
      full_name: t.fullName,
      phone: toWhatsAppNumber(t.phone),
      rent_amount: t.rent,
      due_day: t.dueDay,
      deposit: t.deposit,
      move_in_date: t.moveIn,
      billing_from: t.billingFrom,
    }),
  );
  // Create the rent entry now, so the owner can send a reminder straight away.
  const current = periodOf(today());
  await ensureRecords(sb, current);
  if (t.billingFrom > current) await ensureRecords(sb, t.billingFrom);
}

/**
 * Fixes a tenant's details. A new rent or due day also updates their bills
 * that nothing has been paid or claimed on yet.
 */
export async function updateTenant(
  sb: SB,
  tenantId: string,
  t: Pick<Tenant, "fullName" | "phone" | "rent" | "dueDay" | "deposit">,
) {
  ok(
    await sb
      .from("tenants")
      .update({
        full_name: t.fullName,
        phone: toWhatsAppNumber(t.phone),
        rent_amount: t.rent,
        due_day: t.dueDay,
        deposit: t.deposit,
      })
      .eq("id", tenantId),
  );
  const open: { id: string; period: string }[] = ok(
    await sb
      .from("rent_records")
      .select("id, period")
      .eq("tenant_id", tenantId)
      .in("status", ["pending", "reminded", "requested"]),
  );
  for (const r of open) {
    ok(
      await sb
        .from("rent_records")
        .update({ amount_due: t.rent, due_date: dueDateFor(r.period, t.dueDay) })
        .eq("id", r.id),
    );
  }
}

/** Ends the tenancy: the unit becomes vacant and the tenant's history is kept. */
export async function moveOutTenant(sb: SB, tenantId: string, date: string) {
  ok(
    await sb
      .from("tenants")
      .update({ status: "moved_out", move_out_date: date })
      .eq("id", tenantId),
  );
  // Drop bills from the move-out month onward that nothing was paid or claimed on.
  ok(
    await sb
      .from("rent_records")
      .delete()
      .eq("tenant_id", tenantId)
      .gte("period", periodOf(date))
      .in("status", ["pending", "reminded", "requested"]),
  );
}

// ---------- rent cycle ----------

/** Creates a month's rent entry for every active tenant who doesn't have one. Safe to repeat. */
export async function ensureRecords(sb: SB, period: string) {
  ok(await sb.rpc("generate_rent_records", { p_period: period }));
}

const NEXT_STATUS: Record<MessageKind, RentStatus | null> = {
  reminder: "reminded",
  request: "requested",
  receipt: null,
};
const ORDER: RentStatus[] = ["pending", "reminded", "requested", "claimed", "paid"];

/** Records that a WhatsApp message was opened, and moves the status forward (never back). */
export async function logMessage(
  sb: SB,
  tenantId: string,
  recordId: string | null,
  kind: MessageKind,
) {
  ok(
    await sb
      .from("message_logs")
      .insert({ tenant_id: tenantId, rent_record_id: recordId, kind }),
  );
  const target = NEXT_STATUS[kind];
  if (!recordId || !target) return;
  const earlier = ORDER.slice(0, ORDER.indexOf(target));
  ok(
    await sb
      .from("rent_records")
      .update({ status: target })
      .eq("id", recordId)
      .in("status", earlier),
  );
}

export async function setExtraCharges(
  sb: SB,
  recordId: string,
  amount: number,
  note: string,
) {
  ok(
    await sb
      .from("rent_records")
      .update({ extra_charges: amount, extra_note: note.trim() || null })
      .eq("id", recordId),
  );
}

/** Owner confirmed the money arrived, or recorded a cash / bank payment. */
export async function markPaid(
  sb: SB,
  recordId: string,
  mode: PaymentMode,
  paidOn: string,
  amount: number,
) {
  ok(
    await sb
      .from("rent_records")
      .update({
        status: "paid",
        payment_mode: mode,
        paid_on: paidOn,
        paid_amount: amount,
        rejected_reason: null,
      })
      .eq("id", recordId),
  );
}

/** Owner couldn't find the payment: back to Requested so the tenant can try again. */
export async function rejectClaim(sb: SB, recordId: string, reason: string) {
  ok(
    await sb
      .from("rent_records")
      .update({
        status: "requested",
        proof_path: null,
        claimed_at: null,
        // Always store a reason: the tenant page shows it to explain the rejection.
        rejected_reason: reason.trim().slice(0, 300) || "Payment not received yet",
      })
      .eq("id", recordId),
  );
}

/** Short-lived link to a tenant's payment screenshot (private storage). */
export async function proofUrl(sb: SB, path: string): Promise<string | null> {
  const { data } = await sb.storage
    .from("payment-proofs")
    .createSignedUrl(path, 600);
  return data?.signedUrl ?? null;
}
