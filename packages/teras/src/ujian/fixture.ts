import type { Db } from "../db/sambung";
import { ahli, organisasi, pengguna } from "../db/skema";
import { skemaTetapan } from "../tetapan/skema";

// ---------------------------------------------------------------------------
// IDs (fictional)
// ---------------------------------------------------------------------------

export const ID_ORG = "org-bengkel-jaya-01";
export const ID_PENTADBIR = "usr-pentadbir-01";
export const ID_STAF = "usr-staf-01";
export const ID_PENGGUNA = "usr-pengguna-01";
export const ID_LUAR = "usr-luar-01";

// ---------------------------------------------------------------------------
// Valid tetapan object (one copy for all tests)
// ---------------------------------------------------------------------------

export const tetapanSah = {
  nama: "Bengkel Jaya Motor",
  logo: "",
  warna: "#2B4C3F",
  zonMasa: "Asia/Kuala_Lumpur",
  waktuOperasi: {
    isn: { buka: "08:00", tutup: "17:00" },
    sel: { buka: "08:00", tutup: "17:00" },
    rab: { buka: "08:00", tutup: "17:00" },
    kha: { buka: "08:00", tutup: "17:00" },
    jum: { buka: "08:00", tutup: "12:30" },
    sab: null,
    aha: null,
  },
  tajuk: {
    ms: "Selamat datang ke Bengkel Jaya Motor",
    en: "Welcome to Bengkel Jaya Motor",
  },
  subtajuk: { ms: "Sistem pengurusan bengkel", en: "Workshop management system" },
};

// ---------------------------------------------------------------------------
// Validation helper (moved from skema.test.ts)
// ---------------------------------------------------------------------------

export function mesejRalat(input: unknown): string[] {
  const hasil = skemaTetapan.safeParse(input);
  if (hasil.success) return [];
  return hasil.error.issues.map((i) => i.message);
}

// ---------------------------------------------------------------------------
// Organisation fixture
// ---------------------------------------------------------------------------

export async function buatOrg(
  db: Db,
  id: string = ID_ORG,
  slug: string = "bengkel-jaya",
  nama: string = "Bengkel Jaya Motor",
): Promise<void> {
  await db.insert(organisasi).values({
    id,
    slug,
    nama,
  });
}

// ---------------------------------------------------------------------------
// Pengguna (user) fixture
// ---------------------------------------------------------------------------

export async function buatPengguna(db: Db, id: string): Promise<void> {
  const now = new Date();
  await db.insert(pengguna).values({
    id,
    name: `Pengguna ${id}`,
    email: `${id}@contoh.test`,
    emailVerified: false,
    createdAt: now,
    updatedAt: now,
  });
}

// ---------------------------------------------------------------------------
// Ahli (member) fixture — calls buatPengguna first if needed
// ---------------------------------------------------------------------------

export async function buatAhli(
  db: Db,
  penggunaId: string,
  peranan: "pentadbir" | "staf" | "pengguna",
  organisasiId: string = ID_ORG,
): Promise<void> {
  // Check if pengguna already exists
  const existing = await db.query.pengguna.findFirst({
    where: (fields, { eq }) => eq(fields.id, penggunaId),
  });

  if (!existing) {
    await buatPengguna(db, penggunaId);
  }

  await db.insert(ahli).values({
    organisasi_id: organisasiId,
    pengguna_id: penggunaId,
    peranan,
  });
}
