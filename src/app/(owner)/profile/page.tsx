"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { InstallAppCard } from "@/components/pwa";
import {
  cardClass,
  Field,
  inputClass,
  primaryButton,
  secondaryButton,
} from "@/components/demo/ui";
import { saveProfile } from "@/lib/owner/actions";
import { useOwner } from "@/lib/owner/context";
import type { Owner } from "@/lib/owner/types";
import { isValidUpiId } from "@/lib/upi";
import { toWhatsAppNumber } from "@/lib/whatsapp";

export default function ProfilePage() {
  const { data, run } = useOwner();
  const router = useRouter();
  const firstTime = !data.owner;
  const [form, setForm] = useState<Owner>(
    data.owner ?? { fullName: "", phone: "", upiId: "", payeeName: "" },
  );
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  const set = (k: keyof Owner) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm({ ...form, [k]: e.target.value });
    setSaved(false);
  };

  async function save(e: FormEvent) {
    e.preventDefault();
    setError("");
    const owner: Owner = {
      fullName: form.fullName.trim(),
      phone: form.phone.trim(),
      upiId: form.upiId.trim(),
      payeeName: form.payeeName.trim() || form.fullName.trim(),
    };
    try {
      toWhatsAppNumber(owner.phone);
    } catch {
      return setError("Enter a valid 10-digit mobile number.");
    }
    if (!isValidUpiId(owner.upiId)) {
      return setError(
        "Enter a valid UPI ID, e.g. ramesh@okaxis or 9876543210@ybl.",
      );
    }
    setBusy(true);
    try {
      await run((sb) => saveProfile(sb, data.userId, owner));
      setForm(owner);
      if (firstTime) router.push("/dashboard");
      else setSaved(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-xl px-4 pt-6">
      <h1 className="text-2xl font-semibold">
        {firstTime ? "Set up your profile" : "Profile"}
      </h1>
      <p className="mt-1 mb-5 text-zinc-400">
        {firstTime
          ? "Do this once. Your UPI ID goes into every rent request, so tenants pay you directly."
          : `Signed in as ${data.email}`}
      </p>

      <form onSubmit={save} className={`${cardClass} flex flex-col gap-4 p-5`}>
        <Field label="Your name">
          <input
            required
            value={form.fullName}
            onChange={set("fullName")}
            className={inputClass}
            autoComplete="name"
          />
        </Field>
        <Field label="WhatsApp number" hint="10-digit mobile number">
          <input
            required
            inputMode="tel"
            value={form.phone}
            onChange={set("phone")}
            className={inputClass}
            placeholder="98765 43210"
            autoComplete="tel"
          />
        </Field>
        <Field
          label="UPI ID"
          hint="Tenants pay straight to this. RentEasy never holds money."
        >
          <input
            required
            value={form.upiId}
            onChange={set("upiId")}
            className={inputClass}
            placeholder="yourname@okaxis"
            autoCapitalize="none"
            autoCorrect="off"
          />
        </Field>
        <Field
          label="Payee name"
          hint="The name tenants see in their UPI app. Defaults to your name."
        >
          <input
            value={form.payeeName}
            onChange={set("payeeName")}
            className={inputClass}
          />
        </Field>
        {error && <p className="text-sm text-red-400">{error}</p>}
        <button type="submit" disabled={busy} className={primaryButton}>
          {busy
            ? "Saving…"
            : firstTime
              ? "Save and continue"
              : saved
                ? "Saved ✓"
                : "Save changes"}
        </button>
      </form>

      {!firstTime && (
        <>
          <div className="mt-6">
            <InstallAppCard />
          </div>
          <form action="/auth/signout" method="post" className="mt-6">
            <button className={secondaryButton}>Sign out</button>
          </form>
        </>
      )}
      {firstTime && (
        <form action="/auth/signout" method="post" className="mt-4">
          <button className="text-sm text-zinc-500 underline">Sign out</button>
        </form>
      )}
    </main>
  );
}
