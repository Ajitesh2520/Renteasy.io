import type { Metadata, Viewport } from "next";
import {
  INSTALL_PROMPT_SCRIPT,
  ServiceWorkerRegistration,
} from "@/components/pwa";
import { Background } from "@/components/background";
import "./globals.css";

export const metadata: Metadata = {
  title: "RentEasy",
  applicationName: "RentEasy",
  description: "Collect rent from your tenants over WhatsApp and UPI.",
  appleWebApp: { capable: true, title: "RentEasy", statusBarStyle: "default" },
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192.png", type: "image/png", sizes: "192x192" },
    ],
    shortcut: "/icons/icon-192.png",
    apple: "/icons/apple-touch-icon.png",
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#09090b",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <script dangerouslySetInnerHTML={{ __html: INSTALL_PROMPT_SCRIPT }} />
      </head>
      <body className="min-h-dvh">
        <Background />
        {children}
        <ServiceWorkerRegistration />
      </body>
    </html>
  );
}
