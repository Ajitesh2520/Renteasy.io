import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** Placeholder — the real dashboard is built in phase 6. Phase 0 just proves login + DB work. */
export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: owner }, { count: propertyCount }] = await Promise.all([
    supabase.from("owners").select("full_name, upi_id").eq("id", user.id).single(),
    supabase.from("properties").select("id", { count: "exact", head: true }),
  ]);

  return (
    <main className="mx-auto max-w-3xl px-5 py-10">
      <header className="mb-8 flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <form action="/auth/signout" method="post">
          <button className="text-sm text-stone-600 underline hover:text-stone-900">Sign out</button>
        </form>
      </header>

      <section className="rounded-xl border border-stone-200 bg-white p-6">
        <p className="text-stone-600">Signed in as</p>
        <p className="mb-4 font-medium">{owner?.full_name || user.email}</p>
        <dl className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-stone-500">Properties</dt>
            <dd className="text-xl font-semibold">{propertyCount ?? 0}</dd>
          </div>
          <div>
            <dt className="text-stone-500">UPI ID</dt>
            <dd className="text-xl font-semibold">{owner?.upi_id ?? "Not set"}</dd>
          </div>
        </dl>
      </section>

      <p className="mt-6 text-sm text-stone-500">
        Phase 0 complete: login and database are connected. Next up: owner profile (phase 1).
      </p>
    </main>
  );
}
