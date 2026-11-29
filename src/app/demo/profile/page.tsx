"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  cardClass,
  Field,
  inputClass,
  primaryButton,
  secondaryButton,
} from "@/components/demo/ui";
import { buildSampleData } from "@/lib/demo/sample";
import {
  replaceData,
  resetDemo,
  saveProfile,
  signOut,
  today,
  useDemo,
  type Owner,
} from "@/lib/demo/store";
import { isValidUpiId } from "@/lib/upi";
import { toWhatsAppNumber } from "@/lib/whatsapp";

export default function ProfilePage() {
  const data = useDemo()!;
  const router = useRouter();
  const firstTime = !data.owner;
  const [form, setForm] = useState<Owner>(
    data.owner ?? { fullName: "", phone: "", upiId: "", payeeName: "" },
  );
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  const set = (k: keyof Owner) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm({ ...form, [k]: e.target.value });
    setSaved(false);
  };

  function save(e: FormEvent) {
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
    saveProfile(owner);
    setForm(owner);
    if (firstTime) router.push("/demo/dashboard");
    else setSaved(true);
  }

  function loadSample() {
    if (!data.owner) return;
    const hasData = data.properties.length > 0;
    if (
      hasData &&
      !confirm("Replace your properties and tenants with sample data?")
    )
      return;
    replaceData(buildSampleData(data.owner, today()));
    router.push("/demo/dashboard");
  }

  function reset() {
    if (!confirm("Delete all demo data, including your profile?")) return;
    resetDemo();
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
        <button type="submit" className={primaryButton}>
          {firstTime ? "Save and continue" : saved ? "Saved ✓" : "Save changes"}
        </button>
      </form>

      {!firstTime && (
        <section className={`${cardClass} mt-6 flex flex-col gap-3 p-5`}>
          <h2 className="font-semibold">Demo tools</h2>
          <p className="text-sm text-zinc-400">
            Sample data adds 2 properties, 12 tenants and 6 months of rent
            history. Every sample tenant&apos;s WhatsApp number is yours, so
            test messages come to you.
          </p>
          <div className="flex flex-wrap gap-2">
            <button onClick={loadSample} className={secondaryButton}>
              Load sample data
            </button>
            <button onClick={() => signOut()} className={secondaryButton}>
              Sign out
            </button>
            <button
              onClick={reset}
              className={`${secondaryButton} text-red-400`}
            >
              Reset demo
            </button>
          </div>
        </section>
      )}
    </main>
  );
}
