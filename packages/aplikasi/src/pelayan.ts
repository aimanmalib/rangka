// packages/aplikasi/src/pelayan.ts
// SERVER-ONLY: import as "@rangka/aplikasi/pelayan". Kept out of index.ts so client code and next.config never pull it in.
// Kilang sambungan DB, auth, sesi dan konteks organisasi yang dikongsi semua aplikasi.
// Factory for the DB connection, auth, session and organisation context shared by every app.

import type { Peranan, Tetapan } from "@rangka/teras";
import type { Auth, Db } from "@rangka/teras/pelayan";
import { bacaTetapan, ciptaAuth, organisasiIkutSlug, perananAhli } from "@rangka/teras/pelayan";
import { headers } from "next/headers";
import { cache } from "react";

export { akarRepoDari, bukaDbFail } from "./akar";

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

export interface PilihanPelayan {
  /** Nama kuki sesi, satu setiap aplikasi. / Session cookie name, one per app. */
  namaKuki: string;
  /** Buka (dan migrasi) pangkalan data; disediakan oleh aplikasi. / Opens (and migrates) the database; supplied by the app. */
  bukaDb: () => Promise<Db>;
  /** URL asas bila BETTER_AUTH_URL tiada. / Base URL when BETTER_AUTH_URL is unset. */
  urlAsasLalai: string;
  /** Public sign-up switch, the same function the route passes to `pengendaliAuth`. Absent means off. */
  daftarAwam?: () => boolean;
}

// Pengguna penuh daripada better-auth (sama seperti sebelum ini). / The full better-auth user, as before.
export type PenggunaAuth = NonNullable<Awaited<ReturnType<Auth["api"]["getSession"]>>>["user"];

export interface Pelayan {
  dapatDb: () => Promise<Db>;
  dapatAuth: () => Promise<Auth>;
  sesiSemasa: () => Promise<PenggunaAuth | null>;
  muatKonteksOrg: (slug: string) => Promise<KonteksOrg>;
  /** Public origin of the app: `BETTER_AUTH_URL`, else the config default. The one place it is read for QR targets. */
  urlAsasAplikasi: () => string;
}

// Rahsia pembangunan sahaja: sengaja lemah, tidak dipakai bila NODE_ENV=production.
// Development-only secret: intentionally weak, never used when NODE_ENV=production.
const RAHSIA_PEMBANGUNAN = "rangka-dev-only-secret-tidak-selamat-jangan-guna-produksi";

function rahsiaBerkesan(): string {
  const rahsia = process.env.BETTER_AUTH_SECRET;
  if (rahsia) return rahsia;
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "BETTER_AUTH_SECRET mesti ditetapkan dalam persekitaran produksi. " +
        "Set the BETTER_AUTH_SECRET environment variable to a random 32+ character string.",
    );
  }
  return RAHSIA_PEMBANGUNAN;
}

/**
 * Singleton malas: janji disimpan, dan dibuang bila gagal supaya panggilan seterusnya cuba semula.
 * Lazy singleton: the promise is cached and dropped on failure so the next call retries.
 */
function malas<T>(cipta: () => Promise<T>): () => Promise<T> {
  let janji: Promise<T> | null = null;
  return () => {
    if (janji === null) {
      const semasa = cipta();
      janji = semasa;
      semasa.catch(() => {
        if (janji === semasa) janji = null;
      });
    }
    return janji;
  };
}

export function ciptaPelayan(pilihan: PilihanPelayan): Pelayan {
  const dapatDb = malas(pilihan.bukaDb);

  const dapatAuth = malas(async () => {
    const db = await dapatDb();
    return ciptaAuth(db, {
      rahsia: rahsiaBerkesan(),
      urlAsas: process.env.BETTER_AUTH_URL ?? pilihan.urlAsasLalai,
      namaKuki: pilihan.namaKuki,
      daftarAwam: pilihan.daftarAwam?.() ?? false,
    });
  });

  async function sesiSemasa(): Promise<PenggunaAuth | null> {
    const auth = await dapatAuth();
    const sesi = await auth.api.getSession({ headers: await headers() });
    return sesi?.user ?? null;
  }

  // Satu carian setiap permintaan; layout dan halaman berkongsi hasil. / One lookup per request; layout and page share the result.
  const muatKonteksOrg = cache(async (slug: string): Promise<KonteksOrg> => {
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

  const urlAsasAplikasi = (): string => process.env.BETTER_AUTH_URL ?? pilihan.urlAsasLalai;

  return { dapatDb, dapatAuth, sesiSemasa, muatKonteksOrg, urlAsasAplikasi };
}
