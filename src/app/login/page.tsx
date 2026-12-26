"use client";

import { useState } from "react";
import { cardClass } from "@/components/demo/ui";
import { LogoMark } from "@/components/logo";
import { createClient } from "@/lib/supabase/client";

/**
 * Email login. The email contains both a sign-in link and a 6-digit code.
 * The code matters for the installed app on iPhone: links open in Safari,
 * which keeps a separate login from the home-screen app, so typing the code
 * is the only way to sign in inside the installed app there.
 */
export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function nextPath() {
    const next =
      new URLSearchParams(window.location.search).get("next") ?? "/dashboard";
    return next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
  }

  async function sendEmail(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const { error } = await createClient().auth.signInWithOtp({
      email: email.trim(),
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath())}`,
      },
    });
    setBusy(false);
    if (error) setError(error.message);
    else setStep("code");
  }

  async function verifyCode(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const { error } = await createClient().auth.verifyOtp({
      email: email.trim(),
      token: code.trim(),
      type: "email",
    });
    if (error) {
      setBusy(false);
      setError("That code didn't work. Check it, or request a new email.");
      return;
    }
    // Full page load so the server sees the new session cookie.
    window.location.assign(nextPath());
  }

  const input =
    "rounded-xl border border-white/10 bg-black/40 px-3 py-2.5 text-white shadow-inner shadow-black/40 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30";
  const button =
    "rounded-xl px-4 py-2.5 bg-gradient-to-r from-brand-600 to-brand-500 font-semibold text-white shadow-lg shadow-brand-600/40 transition hover:brightness-110 hover:shadow-brand-500/60 disabled:opacity-60";

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-5 py-10">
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
          <>
            <p className="mb-6 text-zinc-400">
              We&apos;ll email you a sign-in code. No password needed.
            </p>
            <form onSubmit={sendEmail} className="flex flex-col gap-3">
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
                className={input}
              />
              <button type="submit" disabled={busy} className={button}>
                {busy ? "Sending…" : "Email me a code"}
              </button>
            </form>
          </>
        ) : (
          <>
            <p className="mb-6 text-zinc-400">
              We sent an email to <strong>{email}</strong>. Enter the code from
              it, or tap the sign-in link in the email.
            </p>
            <form onSubmit={verifyCode} className="flex flex-col gap-3">
              <label htmlFor="code" className="text-sm font-medium">
                Sign-in code
              </label>
              <input
                id="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6,10}"
                required
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                className={`${input} text-center text-2xl tracking-[0.4em]`}
              />
              <button type="submit" disabled={busy} className={button}>
                {busy ? "Checking…" : "Sign in"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setStep("email");
                  setCode("");
                  setError("");
                }}
                className="text-sm text-zinc-400 underline"
              >
                Use a different email
              </button>
            </form>
          </>
        )}

        {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
      </div>
    </main>
  );
}
