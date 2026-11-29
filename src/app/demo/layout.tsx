import type { Metadata } from "next";
import type { ReactNode } from "react";
import { DemoShell } from "@/components/demo/shell";

export const metadata: Metadata = {
  title: "RentEasy demo",
  robots: { index: false, follow: false },
};

export default function DemoLayout({ children }: { children: ReactNode }) {
  return <DemoShell>{children}</DemoShell>;
}
