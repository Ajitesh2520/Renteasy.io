import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-6 px-5 py-16">
      <p className="text-sm font-medium tracking-wide text-brand-600 uppercase">Rent Manager</p>
      <h1 className="text-4xl font-semibold tracking-tight">
        Stop chasing rent. Send one WhatsApp, get paid on UPI.
      </h1>
      <p className="text-lg text-stone-600">
        Add your building or PG, add tenants, and send reminders and payment requests in one tap.
        See who has paid at a glance.
      </p>
      <div>
        <Link
          href="/login"
          className="inline-flex items-center rounded-lg bg-brand-600 px-5 py-3 font-medium text-white hover:bg-brand-700"
        >
          Owner login
        </Link>
      </div>
    </main>
  );
}
