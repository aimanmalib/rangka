// apps/laman/src/app/manifest.ts
// Web app manifest (served at /manifest.webmanifest). Values come from konfig.json "pwa".
// There is no service worker: the app is installable but not available offline.

import type { MetadataRoute } from "next";
import { routing } from "@/i18n/routing";
import { konfigLaman } from "@/lib/konfigLaman";

export default function manifest(): MetadataRoute.Manifest {
  const { nama, namaPendek, keterangan, warnaTema, warnaLatar } = konfigLaman.pwa;

  return {
    name: nama,
    short_name: namaPendek,
    description: keterangan[routing.defaultLocale],
    start_url: "/",
    display: "standalone",
    theme_color: warnaTema,
    background_color: warnaLatar,
    icons: [
      { src: "/ikon/ikon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/ikon/ikon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/ikon/ikon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
