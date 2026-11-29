import type { Metadata } from "next";

export const dynamic = "force-static";
export const metadata: Metadata = { title: "Offline · RentEasy" };

/** Shown by the service worker when a page can't load because there's no internet. */
export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-4 px-5 text-center">
      <h1 className="text-2xl font-semibold">You&apos;re offline</h1>
      <p className="text-zinc-400">
        RentEasy needs an internet connection to load your properties and
        tenants. Check your connection and try again.
      </p>
      <div>
        {/* A plain link, so the browser does a real page load through the network. */}
        <a
          href="/dashboard"
          className="inline-flex rounded-xl px-5 py-2.5 bg-gradient-to-r from-brand-600 to-brand-500 font-semibold text-white shadow-lg shadow-brand-600/40 transition hover:brightness-110 hover:shadow-brand-500/60"
        >
          Try again
        </a>
      </div>
    </main>
  );
}
