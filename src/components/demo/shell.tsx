"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useDemo } from "@/lib/demo/store";

const NAV = [
  { href: "/demo/dashboard", label: "Dashboard" },
  { href: "/demo/properties", label: "Properties" },
  { href: "/demo/profile", label: "Profile" },
];

/** Where a demo visitor should be, given their sign-in and profile state. */
function redirectFor(
  pathname: string,
  signedIn: boolean,
  hasProfile: boolean,
): string | null {
  if (pathname.startsWith("/demo/d/")) return null; // Tenant page: no login.
  if (!signedIn) return pathname === "/demo" ? null : "/demo";
  if (!hasProfile) return pathname === "/demo/profile" ? null : "/demo/profile";
  if (pathname === "/demo") return "/demo/dashboard";
  return null;
}

export function DemoShell({ children }: { children: ReactNode }) {
  const data = useDemo();
  const pathname = usePathname();
  const router = useRouter();
  const target = data
    ? redirectFor(pathname, !!data.email, !!data.owner)
    : null;

  useEffect(() => {
    if (target) router.replace(target);
  }, [target, router]);

  if (!data || target) {
    return (
      <div
        className="flex min-h-dvh items-center justify-center text-zinc-500"
        aria-live="polite"
      >
        Loading…
      </div>
    );
  }

  const isTenantPage = pathname.startsWith("/demo/d/");
  const showNav = !isTenantPage && data.email && data.owner;

  return (
    <div className="min-h-dvh pb-10">
      <div className="bg-amber-400/10 px-4 py-1.5 text-center text-xs text-amber-300">
        {isTenantPage
          ? "Tenant view · demo. In the live app tenants open this from WhatsApp."
          : "Demo mode · data is saved only in this browser"}
      </div>
      {showNav && (
        <header className="sticky top-0 z-40 border-b border-white/10 bg-black/70 shadow-lg shadow-black/50 backdrop-blur-md">
          <div className="mx-auto flex max-w-3xl items-center gap-4 px-4">
            <Link
              href="/demo/dashboard"
              className="py-3 text-lg font-bold tracking-tight text-brand-400 drop-shadow-[0_0_12px_rgba(229,53,196,0.6)]"
            >
              RentEasy
            </Link>
            <nav className="-mb-px ml-auto flex gap-1 text-sm">
              {NAV.map((n) => {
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
      {children}
    </div>
  );
}
