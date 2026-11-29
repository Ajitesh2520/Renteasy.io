import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-6 px-5 py-16">
      <p className="text-sm font-medium tracking-wide text-brand-400 uppercase">
        RentEasy
      </p>
      <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
        Stop chasing rent.{" "}
        <span className="bg-gradient-to-r from-brand-400 to-brand-300 bg-clip-text text-transparent drop-shadow-[0_0_24px_rgba(229,53,196,0.45)]">
          Send one WhatsApp, get paid on UPI.
        </span>
      </h1>
      <p className="text-lg text-zinc-400">
        Add your building or PG, add tenants, and send reminders and payment
        requests in one tap. See who has paid at a glance.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link
          href="/login"
          className="inline-flex items-center rounded-xl px-5 py-3 bg-gradient-to-r from-brand-600 to-brand-500 font-semibold text-white shadow-lg shadow-brand-600/40 transition hover:brightness-110 hover:shadow-brand-500/60"
        >
          Owner login
        </Link>
        <Link
          href="/demo"
          className="inline-flex items-center rounded-xl border border-white/10 bg-zinc-800/80 px-5 py-3 font-medium text-zinc-100 shadow-md shadow-black/50 transition hover:border-brand-500/50"
        >
          Try the demo
        </Link>
      </div>
    </main>
  );
}
