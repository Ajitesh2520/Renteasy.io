import type { MetadataRoute } from "next";

/** Served at /manifest.webmanifest. Makes the app installable ("Add to home screen"). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/dashboard",
    name: "RentEasy",
    short_name: "RentEasy",
    description: "Collect rent from your tenants over WhatsApp and UPI.",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#09090b",
    theme_color: "#09090b",
    categories: ["finance", "productivity"],
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
