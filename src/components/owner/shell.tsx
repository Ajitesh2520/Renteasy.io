"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { cardClass, secondaryButton } from "@/components/demo/ui";
import { useOwnerContext } from "@/lib/owner/context";

const NAV = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/properties", label: "Properties" },
  { href: "/profile", label: "Profile" },
];

function Centered({ children }: { children: ReactNode }) {
  return (
    <div
      className="flex min-h-dvh items-center justify-center px-4 text-zinc-400"
      aria-live="polite"
    >
      {children}
    </div>
  );
}

export function OwnerShell({ children }: { children: ReactNode }) {
  const { data, loading, error, refresh } = useOwnerContext();
  const pathname = usePathname();
  const router = useRouter();
  // New owners set up their profile (UPI ID) before anything else.
  const needsProfile =
    !!data && !data.suspended && !data.owner && pathname !== "/profile";

  useEffect(() => {
    if (needsProfile) router.replace("/profile");
  }, [needsProfile, router]);

  if (!data) {
    return (
      <Centered>
        {loading || !error ? (
          "Loading…"
        ) : (
          <div className={`${cardClass} max-w-sm p-6 text-center`}>
            <p className="font-medium text-white">Couldn&apos;t load your data</p>
            <p className="mt-1 text-sm">{error}</p>
            <button onClick={() => void refresh()} className={`${secondaryButton} mt-4`}>
              Try again
            </button>
          </div>
        )}
      </Centered>
    );
  }

  if (data.suspended) {
    return (
      <Centered>
        <div className={`${cardClass} max-w-sm p-6 text-center`}>
          <p className="font-medium text-white">Your account is paused</p>
          <p className="mt-1 text-sm">
            Contact RentEasy support to turn it back on. Your data is safe.
          </p>
          <form action="/auth/signout" method="post" className="mt-4">
            <button className={secondaryButton}>Sign out</button>
          </form>
        </div>
      </Centered>
    );
  }

  if (needsProfile) return <Centered>Loading…</Centered>;

  return (
    <div className="min-h-dvh pb-10">
      {data.owner && (
        <header className="sticky top-0 z-40 border-b border-white/10 bg-black/70 shadow-lg shadow-black/50 backdrop-blur-md">
          <div className="mx-auto flex max-w-3xl items-center gap-4 px-4">
            <Link
              href="/dashboard"
              className="py-3 text-lg font-bold tracking-tight text-brand-400 drop-shadow-[0_0_12px_rgba(229,53,196,0.6)]"
            >
              RentEasy
            </Link>
            <nav className="-mb-px ml-auto flex gap-1 text-sm">
              {[...NAV, ...(data.isAdmin ? [{ href: "/admin", label: "Admin" }] : [])].map((n) => {
                const active =
                  pathname === n.href || pathname.startsWith(`${n.href}/`);
                return (
                  <Link
                    key={n.href}
                    href={n.href}
                    className={`border-b-2 px-2.5 py-3 font-medium ${
                      active
                        ? "border-brand-500 text-brand-400"
                        : "border-transparent text-zinc-400 hover:text-white"
                    }`}
                  >
                    {n.label}
                  </Link>
                );
              })}
            </nav>
          </div>
        </header>
      )}
      {error && (
        <p className="bg-red-500/10 px-4 py-2 text-center text-sm text-red-400">
          Couldn&apos;t refresh: {error}
        </p>
      )}
      {children}
    </div>
  );
}
