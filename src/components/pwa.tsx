"use client";

import { useEffect, useState } from "react";

/**
 * Runs before React loads (inlined in <head> by app/layout.tsx) so the browser's
 * one-time install event is never missed. It also stops Chrome's own install
 * banner, so tenants opening a dues link aren't asked to install the owner app.
 */
export const INSTALL_PROMPT_SCRIPT = `
window.addEventListener("beforeinstallprompt", function (e) {
  e.preventDefault();
  window.__installPrompt = e;
  window.dispatchEvent(new Event("installpromptchange"));
});
window.addEventListener("appinstalled", function () {
  window.__installPrompt = null;
  window.dispatchEvent(new Event("installpromptchange"));
});`;

/** Registers the service worker. Production only, so it never caches dev builds. */
export function ServiceWorkerRegistration() {
  useEffect(() => {
    if (
      process.env.NODE_ENV !== "production" ||
      !("serviceWorker" in navigator)
    )
      return;
    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .catch((err) => console.error("Service worker registration failed", err));
  }, []);
  return null;
}

type InstallState =
  "unknown" | "installed" | "can-prompt" | "ios" | "unavailable";

function detect(): InstallState {
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    navigator.standalone === true;
  if (standalone) return "installed";
  if (window.__installPrompt) return "can-prompt";
  if (/iphone|ipad|ipod/i.test(navigator.userAgent)) return "ios";
  return "unavailable";
}

/**
 * "Install RentEasy" card for owner pages.
 * Android (Chrome): one-tap install button. iPhone: Share → Add to Home Screen hint.
 * Hidden once installed, or on browsers that can't install.
 */
export function InstallAppCard() {
  const [state, setState] = useState<InstallState>("unknown");

  useEffect(() => {
    const sync = () => setState(detect());
    sync();
    window.addEventListener("installpromptchange", sync);
    return () => window.removeEventListener("installpromptchange", sync);
  }, []);

  async function install() {
    const prompt = window.__installPrompt;
    if (!prompt) return;
    await prompt.prompt();
    await prompt.userChoice;
    window.__installPrompt = null; // The event can only be used once.
    setState(detect());
  }

  if (state !== "can-prompt" && state !== "ios") return null;

  return (
    <section className="flex items-center gap-4 rounded-2xl border border-brand-500/30 bg-brand-500/10 p-4 shadow-[0_12px_32px_-12px_rgba(229,53,196,0.4)]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/icons/icon-192.png"
        alt=""
        width={44}
        height={44}
        className="rounded-lg"
      />
      <div className="flex-1">
        <p className="font-medium text-brand-400">
          Install RentEasy on your phone
        </p>
        <p className="text-sm text-zinc-400">
          {state === "ios"
            ? "Tap the Share button, then “Add to Home Screen”."
            : "Open it from your home screen like any other app."}
        </p>
      </div>
      {state === "can-prompt" && (
        <button
          onClick={install}
          className="rounded-lg px-4 py-2 text-sm bg-gradient-to-r from-brand-600 to-brand-500 font-semibold text-white shadow-lg shadow-brand-600/40 transition hover:brightness-110 hover:shadow-brand-500/60"
        >
          Install
        </button>
      )}
    </section>
  );
}
