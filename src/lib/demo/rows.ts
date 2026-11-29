/** Joins demo data into the rows the dashboard lists, and builds each row's WhatsApp links. */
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
import {
  duesUrl,
  type DemoState,
  type MessageKind,
  type MessageLog,
  type Owner,
  type Property,
  type Tenant,
  type Unit,
} from "./store";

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
  s: DemoState,
  period: string,
  today: string,
): DashboardRow[] {
  const rows: DashboardRow[] = [];
  for (const record of s.records) {
    if (record.period !== period) continue;
    const tenant = s.tenants.find((t) => t.id === record.tenantId);
    const unit = tenant && s.units.find((u) => u.id === tenant.unitId);
    const property = unit && s.properties.find((p) => p.id === unit.propertyId);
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
    duesUrl: duesUrl(row.tenant.id),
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
