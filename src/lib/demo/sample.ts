/**
 * Sample data for pitching: two properties, 12 tenants and six months of rent history,
 * so the dashboard and trends have something to show.
 *
 * Every sample tenant's WhatsApp number is the owner's own number, so test messages
 * arrive on the presenter's phone instead of going to strangers.
 */
import {
  addMonths,
  dueDateFor,
  periodOf,
  toISODate,
  type RentRecord,
  type RentStatus,
} from "@/lib/rent";
import {
  newId,
  type DemoState,
  type Owner,
  type Property,
  type Tenant,
  type Unit,
} from "./store";

/** Small seeded random generator, so the sample looks the same every time. */
function seeded(seed: number) {
  return () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
}

function shiftDate(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

/** A clearly labelled placeholder image standing in for a tenant's payment screenshot. */
export function sampleScreenshot(amount: string, payee: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="560" viewBox="0 0 360 560">
<rect width="360" height="560" fill="#f5f5f4"/>
<rect x="20" y="40" width="320" height="440" rx="16" fill="#fff" stroke="#d6d3d1"/>
<circle cx="180" cy="120" r="34" fill="#16a34a"/>
<path d="M164 120l11 11 21-23" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
<text x="180" y="200" font-family="sans-serif" font-size="18" text-anchor="middle" fill="#57534e">Payment sent</text>
<text x="180" y="250" font-family="sans-serif" font-size="36" font-weight="bold" text-anchor="middle" fill="#1c1917">${amount}</text>
<text x="180" y="300" font-family="sans-serif" font-size="15" text-anchor="middle" fill="#57534e">To ${payee.replace(/[<>&"]/g, "")}</text>
<text x="180" y="400" font-family="sans-serif" font-size="14" font-weight="bold" text-anchor="middle" fill="#b91c1c">SAMPLE SCREENSHOT · DEMO ONLY</text>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

type Seed = {
  unit: number;
  name: string;
  rent: number;
  dueDay: number;
  monthsAgo: number;
};

export function buildSampleData(
  owner: Owner,
  onDate: string,
): Pick<
  DemoState,
  "properties" | "units" | "tenants" | "records" | "messages"
> {
  const rand = seeded(42);
  const current = periodOf(onDate);

  const building: Property = {
    id: newId(),
    name: "Sai Residency",
    address: "Plot 12, Sector 5, Kharghar",
    type: "building",
  };
  const pg: Property = {
    id: newId(),
    name: "Green Leaf PG",
    address: "Near City College, Andheri East",
    type: "pg",
  };

  const flatLabels = [
    "Flat 101",
    "Flat 102",
    "Flat 103",
    "Flat 104",
    "Flat 201",
    "Flat 202",
    "Flat 203",
    "Flat 204",
  ];
  const units: Unit[] = [
    ...flatLabels.map((label) => ({
      id: newId(),
      propertyId: building.id,
      label,
      kind: "flat" as const,
      defaultRent: label.startsWith("Flat 2") ? 16000 : 14000,
    })),
    ...[1, 2, 3, 4, 5, 6].map((n) => ({
      id: newId(),
      propertyId: pg.id,
      label: `Bed ${n}`,
      kind: "bed" as const,
      defaultRent: 6500,
    })),
  ];

  // Units 3 and 11 (Flat 104, Bed 4) are vacant.
  const seeds: Seed[] = [
    { unit: 0, name: "Rahul Sharma", rent: 14000, dueDay: 5, monthsAgo: 14 },
    { unit: 1, name: "Priya Nair", rent: 14500, dueDay: 5, monthsAgo: 9 },
    { unit: 2, name: "Amit Verma", rent: 14000, dueDay: 7, monthsAgo: 20 },
    { unit: 4, name: "Sneha Iyer", rent: 16000, dueDay: 5, monthsAgo: 11 },
    { unit: 5, name: "Vikram Singh", rent: 16500, dueDay: 10, monthsAgo: 7 },
    { unit: 6, name: "Anjali Gupta", rent: 16000, dueDay: 5, monthsAgo: 3 },
    { unit: 7, name: "Rohan Mehta", rent: 17000, dueDay: 1, monthsAgo: 16 },
    { unit: 8, name: "Karan Patel", rent: 6500, dueDay: 1, monthsAgo: 8 },
    { unit: 9, name: "Neha Joshi", rent: 6500, dueDay: 1, monthsAgo: 6 },
    { unit: 10, name: "Arjun Reddy", rent: 6500, dueDay: 3, monthsAgo: 10 },
    { unit: 12, name: "Pooja Das", rent: 7000, dueDay: 3, monthsAgo: 2 },
    { unit: 13, name: "Sameer Khan", rent: 6500, dueDay: 1, monthsAgo: 12 },
  ];

  const tenants: Tenant[] = seeds.map((s) => ({
    id: newId(),
    unitId: units[s.unit].id,
    fullName: s.name,
    phone: owner.phone,
    rent: s.rent,
    dueDay: s.dueDay,
    deposit: s.rent * 2,
    moveIn: dueDateFor(addMonths(current, -s.monthsAgo), 1),
    moveOut: null,
    status: "active",
  }));

  // A past tenant of Flat 104, so the unit shows move-out history.
  tenants.push({
    id: newId(),
    unitId: units[3].id,
    fullName: "Deepak Rao",
    phone: owner.phone,
    rent: 13500,
    dueDay: 5,
    deposit: 27000,
    moveIn: dueDateFor(addMonths(current, -18), 1),
    moveOut: dueDateFor(addMonths(current, -2), 28),
    status: "moved_out",
  });

  // This month's state per tenant, in seed order: a realistic mix for the pitch.
  const thisMonth: RentStatus[] = [
    "paid",
    "paid",
    "requested",
    "paid",
    "reminded",
    "claimed",
    "paid",
    "paid",
    "pending",
    "paid",
    "requested",
    "paid",
  ];

  const records: RentRecord[] = [];
  const messages: DemoState["messages"] = [];

  for (const t of tenants) {
    const idx = tenants.indexOf(t);
    for (let back = 5; back >= 0; back--) {
      const period = addMonths(current, -back);
      if (t.moveIn > dueDateFor(period, 28)) continue;
      if (t.moveOut && t.moveOut < period) continue;

      const dueDate = dueDateFor(period, t.dueDay);
      const extra = t.unitId === units[4].id && back === 0 ? 850 : 0;
      const status: RentStatus =
        back === 0 && t.status === "active" ? thisMonth[idx] : "paid";
      const late = Math.round(rand() * 9) - 3 + (rand() < 0.1 ? 8 : 0);
      const paidOn =
        status === "paid" ? [shiftDate(dueDate, late), onDate].sort()[0] : null;
      const mode = rand() < 0.8 ? "upi" : rand() < 0.5 ? "cash" : "bank";
      const id = newId();

      records.push({
        id,
        tenantId: t.id,
        period,
        dueDate,
        amount: t.rent,
        extraCharges: extra,
        extraNote: extra ? "Electricity" : null,
        status,
        paidOn,
        paidAmount: status === "paid" ? t.rent + extra : null,
        mode: status === "paid" ? mode : null,
        proof:
          status === "claimed"
            ? sampleScreenshot(
                `₹${(t.rent + extra).toLocaleString("en-IN")}`,
                owner.payeeName,
              )
            : null,
        claimedAt: status === "claimed" ? new Date().toISOString() : null,
      });

      if (back === 0 && (status === "reminded" || status === "requested")) {
        messages.push({
          id: newId(),
          tenantId: t.id,
          recordId: id,
          kind: status === "reminded" ? "reminder" : "request",
          sentAt: new Date(`${shiftDate(dueDate, -2)}T10:00:00`).toISOString(),
        });
      }
    }
  }

  return { properties: [building, pg], units, tenants, records, messages };
}
