"use client";

import { useState, type FormEvent } from "react";
import { LogoMark } from "@/components/logo";
import { cardClass, inputClass, primaryButton } from "@/components/demo/ui";
import { signIn } from "@/lib/demo/store";

/** Demo login: same two steps as the real one, but any 6-digit code works and no email is sent. */
export default function DemoLoginPage() {
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");

  function sendCode(e: FormEvent) {
    e.preventDefault();
    setStep("code");
  }

  function verify(e: FormEvent) {
    e.preventDefault();
    signIn(email);
  }

  return (
    <main className="mx-auto flex min-h-[90dvh] max-w-sm flex-col justify-center px-5 py-10">
      <div className="mb-6 flex flex-col items-center text-center">
        <LogoMark />
        <p className="mt-3 text-xl font-bold tracking-tight text-brand-400 drop-shadow-[0_0_12px_rgba(229,53,196,0.5)]">
          RentEasy
        </p>
        <p className="text-sm text-zinc-400">
          Collect rent on WhatsApp &amp; UPI
        </p>
      </div>
      <div className={`${cardClass} p-6`}>
        <h1 className="mb-1 text-2xl font-semibold">Owner login</h1>

        {step === "email" ? (
          <form onSubmit={sendCode} className="mt-4 flex flex-col gap-3">
            <p className="text-zinc-400">
              We&apos;ll email you a 6-digit sign-in code. No password needed.
            </p>
            <label htmlFor="email" className="text-sm font-medium">
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputClass}
            />
            <button type="submit" className={primaryButton}>
              Email me a code
            </button>
          </form>
        ) : (
          <form onSubmit={verify} className="mt-4 flex flex-col gap-3">
            <p className="text-zinc-400">
              We sent a code to <strong>{email}</strong>.
            </p>
            <p className="rounded-lg bg-amber-400/10 p-3 text-sm text-amber-300">
              Demo: no email is sent. Type any 6 digits, e.g. 123456.
            </p>
            <label htmlFor="code" className="text-sm font-medium">
              Sign-in code
            </label>
            <input
              id="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              required
              autoFocus
              value={code}
              onChange={(e) =>
                setCode(e.target.value.replace(/\D/g, "").slice(0, 6))
              }
              className={`${inputClass} text-center text-2xl tracking-[0.4em]`}
            />
            <button
              type="submit"
              className={primaryButton}
              disabled={code.length !== 6}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => setStep("email")}
              className="text-sm text-zinc-400 underline"
            >
              Use a different email
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
