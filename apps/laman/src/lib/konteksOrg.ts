// apps/laman/src/lib/konteksOrg.ts
// SERVER-ONLY. One lookup per request for everything under /[locale]/o/[slug]:
// session, organisation, the user's role and the organisation settings.
// Wrapped in React cache() so the layout and the page share one result.

import type { Peranan, Tetapan } from "@rangka/teras";
import { bacaTetapan, organisasiIkutSlug, perananAhli } from "@rangka/teras/pelayan";
import { cache } from "react";
import { dapatDb, sesiSemasa } from "./pelayan";

export interface PenggunaSesi {
  id: string;
  name: string;
  email: string;
}

export interface OrgRingkas {
  id: string;
  slug: string;
  nama: string;
}

export type KonteksOrg =
  | { jenis: "belum-masuk" }
  | { jenis: "tiada-org" }
  | { jenis: "tiada-akses"; pengguna: PenggunaSesi }
  | { jenis: "ok"; pengguna: PenggunaSesi; organisasi: OrgRingkas; peranan: Peranan; tetapan: Tetapan };

export const muatKonteksOrg = cache(async (slug: string): Promise<KonteksOrg> => {
  const sesi = await sesiSemasa();
  if (sesi === null) return { jenis: "belum-masuk" };
  const pengguna: PenggunaSesi = { id: sesi.id, name: sesi.name, email: sesi.email };

  const db = await dapatDb();
  const org = await organisasiIkutSlug(db, slug);
  if (org === null) return { jenis: "tiada-org" };

  const peranan = await perananAhli(db, org.id, pengguna.id);
  if (peranan === null) return { jenis: "tiada-akses", pengguna };

  const tetapan = await bacaTetapan(db, org.id);
  return { jenis: "ok", pengguna, organisasi: org, peranan, tetapan };
});
