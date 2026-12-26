/**
 * Owner-app data, shaped like the demo's so the screens port over directly.
 * Each type maps one Supabase table (see supabase/migrations).
 */
import type { RentRecord } from "@/lib/rent";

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

export type UnitKind = "flat" | "room" | "bed" | "shop" | "other";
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
  /** Digits only, with country code: "919876543210". */
  phone: string;
  rent: number;
  dueDay: number;
  deposit: number;
  moveIn: string;
  moveOut: string | null;
  status: "active" | "moved_out";
  /** Secret code in the tenant's dues link: /d/<duesToken>. */
  duesToken: string;
  /** First month RentEasy bills, e.g. "2027-01-01". */
  billingFrom: string | null;
};

export type MessageKind = "reminder" | "request" | "receipt";
export type MessageLog = {
  id: string;
  tenantId: string;
  recordId: string | null;
  kind: MessageKind;
  sentAt: string;
};

export type OwnerData = {
  userId: string;
  email: string;
  /** Null until the owner saves their profile (name, phone, UPI ID). */
  owner: Owner | null;
  suspended: boolean;
  /** Platform super admin: sees the Admin tab. */
  isAdmin: boolean;
  properties: Property[];
  units: Unit[];
  tenants: Tenant[];
  /** Rent records from the last 6 months onward. `proof` holds the storage path. */
  records: RentRecord[];
  messages: MessageLog[];
};
