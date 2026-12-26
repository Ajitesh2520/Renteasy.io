import type { Metadata } from "next";
import type { ReactNode } from "react";

// Per-user page: render on each request, never at build time.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "RentEasy admin",
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  return children;
}
