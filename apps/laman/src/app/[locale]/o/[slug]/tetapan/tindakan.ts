"use server";

// apps/laman/src/app/[locale]/o/[slug]/tetapan/tindakan.ts
// Server action: save organisation settings.
// Re-checks session + role before calling simpanTetapan.
// Catches RalatAkses → returns a safe serialisable error.

import { pengawalPeranan, RalatAkses, simpanTetapan } from "@rangka/teras/pelayan";
import { revalidatePath } from "next/cache";
import { dapatDb, sesiSemasa } from "@/lib/pelayan";

// ---------------------------------------------------------------------------
// Return type — must be serialisable (passed back to the client)
// ---------------------------------------------------------------------------

export interface HasilTindakan {
  ok: boolean;
  ralat?: Array<{ medan: string; kunci: string }>;
}

// ---------------------------------------------------------------------------
// simpanTetapanTindakan
// Called by BorangTetapan's form submit handler.
// slug      — the organisation slug from the URL
// locale    — current locale (for revalidatePath)
// data      — raw form data (validated by simpanTetapan via zod)
// ---------------------------------------------------------------------------

export async function simpanTetapanTindakan(slug: string, locale: string, data: unknown): Promise<HasilTindakan> {
  // 1. Authenticate
  const pengguna = await sesiSemasa();
  if (pengguna === null) {
    return {
      ok: false,
      ralat: [{ medan: "umum", kunci: "ralat.tiadaAkses" }],
    };
  }

  const db = await dapatDb();

  // 2. Re-check role — guard against CSRF / privilege escalation
  const pengawal = await pengawalPeranan(db, {
    penggunaId: pengguna.id,
    slug,
    dibenarkan: ["pentadbir"],
  });

  if (pengawal.jenis !== "ok") {
    return {
      ok: false,
      ralat: [{ medan: "umum", kunci: "ralat.tiadaAkses" }],
    };
  }

  // 3. Save — simpanTetapan may throw RalatAkses (double-check inside)
  try {
    const hasil = await simpanTetapan(db, {
      organisasiId: pengawal.organisasi.id,
      aktorId: pengguna.id,
      data,
    });

    if (!hasil.ok) {
      return { ok: false, ralat: hasil.ralat };
    }

    // 4. Revalidate so the server component re-fetches fresh settings
    revalidatePath(`/${locale}/o/${slug}/tetapan`);

    return { ok: true };
  } catch (e) {
    if (e instanceof RalatAkses) {
      return {
        ok: false,
        ralat: [{ medan: "umum", kunci: "ralat.tiadaAkses" }],
      };
    }
    throw e;
  }
}
