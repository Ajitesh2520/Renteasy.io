import type { Metadata } from "next";
import type { ReactNode } from "react";
import { OwnerShell } from "@/components/owner/shell";
import { OwnerDataProvider } from "@/lib/owner/context";

// Per-owner pages: render on each request, never at build time (the build has no Supabase keys).
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

/** Signed-in owner screens. Middleware already sends signed-out visitors to /login. */
export default function OwnerLayout({ children }: { children: ReactNode }) {
  return (
    <OwnerDataProvider>
      <OwnerShell>{children}</OwnerShell>
    </OwnerDataProvider>
  );
}
