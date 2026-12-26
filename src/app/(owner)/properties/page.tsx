"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  cardClass,
  Field,
  inputClass,
  Modal,
  primaryButton,
} from "@/components/demo/ui";
import { addProperty } from "@/lib/owner/actions";
import { useOwner } from "@/lib/owner/context";
import type { PropertyType } from "@/lib/owner/types";

export default function PropertiesPage() {
  const { data } = useOwner();
  const [adding, setAdding] = useState(false);

  return (
    <main className="mx-auto max-w-3xl px-4 pt-6">
      <div className="mb-5 flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Properties</h1>
        <button onClick={() => setAdding(true)} className={primaryButton}>
          + Add property
        </button>
      </div>

      {data.properties.length === 0 ? (
        <div className={`${cardClass} p-8 text-center`}>
          <p className="font-medium">No properties yet</p>
          <p className="mt-1 text-sm text-zinc-400">
            Add your building or PG, then its flats, rooms or beds.
          </p>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {data.properties.map((p) => {
            const units = data.units.filter((u) => u.propertyId === p.id);
            const occupied = units.filter((u) =>
              data.tenants.some(
                (t) => t.unitId === u.id && t.status === "active",
              ),
            ).length;
            return (
              <li key={p.id}>
                <Link
                  href={`/properties/${p.id}`}
                  className={`${cardClass} block p-5 hover:border-brand-500`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold">{p.name}</p>
                    <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs text-zinc-400">
                      {p.type === "pg" ? "PG" : "Building"}
                    </span>
                  </div>
                  {p.address && (
                    <p className="mt-0.5 text-sm text-zinc-500">{p.address}</p>
                  )}
                  <p className="mt-3 text-sm text-zinc-300">
                    {units.length === 0
                      ? "No units yet"
                      : `${occupied} of ${units.length} ${p.type === "pg" ? "beds/rooms" : "units"} occupied`}
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {adding && <AddPropertyModal onClose={() => setAdding(false)} />}
    </main>
  );
}

function AddPropertyModal({ onClose }: { onClose: () => void }) {
  const { run } = useOwner();
  const router = useRouter();
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [type, setType] = useState<PropertyType>("building");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const id = await run((sb) =>
        addProperty(sb, { name: name.trim(), address: address.trim(), type }),
      );
      router.push(`/properties/${id}?new=1`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <Modal title="Add property" onClose={onClose}>
      <form onSubmit={save} className="flex flex-col gap-4">
        <Field label="Name">
          <input
            required
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={inputClass}
            placeholder="Sai Residency"
          />
        </Field>
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-sm font-medium">Type</legend>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ["building", "Building / flats"],
                ["pg", "PG / hostel"],
              ] as const
            ).map(([value, label]) => (
              <label
                key={value}
                className={`cursor-pointer rounded-lg border px-3 py-2.5 text-center text-sm font-medium ${
                  type === value
                    ? "border-brand-500 bg-brand-500/15 text-brand-400"
                    : "border-white/15 text-zinc-300"
                }`}
              >
                <input
                  type="radio"
                  name="type"
                  value={value}
                  checked={type === value}
                  onChange={() => setType(value)}
                  className="sr-only"
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
        <Field label="Address">
          <input
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className={inputClass}
          />
        </Field>
        {error && <p className="text-sm text-red-400">{error}</p>}
        <button type="submit" disabled={busy} className={primaryButton}>
          {busy ? "Saving…" : "Save and add units"}
        </button>
      </form>
    </Modal>
  );
}
