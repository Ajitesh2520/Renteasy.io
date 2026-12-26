import type { Metadata } from "next";
import type { ReactNode } from "react";
import { OwnerShell } from "@/components/owner/shell";
import { OwnerDataProvider } from "@/lib/owner/context";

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
