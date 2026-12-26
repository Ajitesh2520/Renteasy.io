/** Joins owner data into the rows the dashboard lists, and builds each row's WhatsApp links. */
import {
  displayStatus,
  totalDue,
  type DisplayStatus,
  type RentRecord,
} from "@/lib/rent";
import {
  buildWhatsAppLink,
  collectionMessage,
  receiptMessage,
  reminderMessage,
} from "@/lib/whatsapp";
import type {
  MessageKind,
  MessageLog,
  Owner,
  OwnerData,
  Property,
  Tenant,
  Unit,
} from "./types";

export type DashboardRow = {
  record: RentRecord;
  tenant: Tenant;
  unit: Unit;
  property: Property;
  status: DisplayStatus;
  total: number;
  lastMessage: MessageLog | null;
};

const SORT: Record<DisplayStatus, number> = {
  claimed: 0,
  overdue: 1,
  pending: 2,
  paid: 3,
};

export function dashboardRows(
  s: OwnerData,
  period: string,
  today: string,
): DashboardRow[] {
  const tenants = new Map(s.tenants.map((t) => [t.id, t]));
  const units = new Map(s.units.map((u) => [u.id, u]));
  const properties = new Map(s.properties.map((p) => [p.id, p]));
  const rows: DashboardRow[] = [];
  for (const record of s.records) {
    if (record.period !== period) continue;
    const tenant = tenants.get(record.tenantId);
    const unit = tenant && units.get(tenant.unitId);
    const property = unit && properties.get(unit.propertyId);
    if (!tenant || !unit || !property) continue;
    const msgs = s.messages.filter((m) => m.recordId === record.id);
    rows.push({
      record,
      tenant,
      unit,
      property,
      status: displayStatus(record, today),
      total: totalDue(record),
      lastMessage: msgs.at(-1) ?? null,
    });
  }
  return rows.sort(
    (a, b) =>
      SORT[a.status] - SORT[b.status] ||
      a.property.name.localeCompare(b.property.name) ||
      a.unit.label.localeCompare(b.unit.label, undefined, { numeric: true }),
  );
}

export function duesUrl(tenant: Tenant): string {
  return `${window.location.origin}/d/${tenant.duesToken}`;
}

/** The WhatsApp message text for a row. */
export function messageFor(
  kind: MessageKind,
  row: DashboardRow,
  owner: Owner,
): string {
  const base = {
    tenantName: row.tenant.fullName.split(" ")[0],
    propertyName: row.property.name,
    unitLabel: row.unit.label,
    period: row.record.period,
    dueDate: row.record.dueDate,
    amount: row.total,
    duesUrl: duesUrl(row.tenant),
    overdue: row.status === "overdue",
  };
  if (kind === "reminder") return reminderMessage(base);
  if (kind === "request") {
    return collectionMessage({
      ...base,
      upiId: owner.upiId,
      payeeName: owner.payeeName,
    });
  }
  return receiptMessage({
    ...base,
    amount: row.record.paidAmount ?? row.total,
    paidOn: row.record.paidOn ?? row.record.dueDate,
    mode: row.record.mode ?? "upi",
  });
}

export function whatsAppLinkFor(
  kind: MessageKind,
  row: DashboardRow,
  owner: Owner,
): string {
  return buildWhatsAppLink(row.tenant.phone, messageFor(kind, row, owner));
}
