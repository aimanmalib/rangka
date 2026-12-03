// Helpers of the sweep and reset tests (demo tasks 8 and 9). Tests only. Invented values only.

import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import type { Db } from "../../db/sambung";
import { akaun, demoOrganisasi, sesi } from "../../db/skema";
import type { BahagianDemoAplikasi, HasilKlon } from "../klon";
import { bahagianKosong, jadualTeras, klonUji } from "./klonUjian";
import type { TemplatDisemai } from "./templat";

/** An app part of the given name that copies nothing; `padam` calls are recorded (the ids it was given). */
export function bahagianUji(
  aplikasi: string,
  panggilan: string[][] = [],
  padam?: BahagianDemoAplikasi["padam"],
): BahagianDemoAplikasi {
  return {
    ...bahagianKosong,
    aplikasi,
    padam:
      padam ??
      (async (_tx, ids) => {
        panggilan.push([...ids]);
      }),
  };
}

/**
 * A demo tenant of `bahagian.aplikasi` cloned from `templat` at the instant `sekarang`, with its expiry set to `tamat`,
 * and a login session and an account row for each of its users (so a sweep must remove those too).
 */
export async function buatTenanUji(
  db: Db,
  pilihan: {
    templat: TemplatDisemai;
    bahagian: BahagianDemoAplikasi;
    sekarang: number;
    tamat: number;
    benih: number;
    /** Template key written to the marker (default: the app name). */
    kunciTemplat?: string;
  },
): Promise<HasilKlon> {
  const { templat, bahagian, sekarang, tamat, benih, kunciTemplat } = pilihan;
  const hasil = await klonUji(db, templat, bahagian, {
    sekarang,
    benih,
    ...(kunciTemplat === undefined ? {} : { kunciTemplat }),
  });
  await db
    .update(demoOrganisasi)
    .set({ tamat_pada: tamat })
    .where(eq(demoOrganisasi.organisasi_id, hasil.organisasiId));
  for (const id of [...hasil.pengguna.values()].flat()) await tambahLogin(db, id);
  return hasil;
}

/** One login session and one credential account for a user. */
export async function tambahLogin(db: Db, penggunaId: string): Promise<void> {
  const masa = new Date(0);
  await db.insert(sesi).values({
    id: randomUUID(),
    expiresAt: masa,
    token: randomUUID(),
    createdAt: masa,
    updatedAt: masa,
    userId: penggunaId,
  });
  await db.insert(akaun).values({
    id: randomUUID(),
    accountId: penggunaId,
    providerId: "credential",
    userId: penggunaId,
    createdAt: masa,
    updatedAt: masa,
  });
}

/** Every row of every teras table, each table sorted by its serialised rows, so two dumps compare with `toEqual`. */
export async function tebukTeras(db: Db): Promise<Record<string, Record<string, unknown>[]>> {
  const hasil: Record<string, Record<string, unknown>[]> = {};
  for (const [nama, t] of Object.entries(jadualTeras)) {
    const baris = (await db.select().from(t)) as Record<string, unknown>[];
    hasil[nama] = baris.sort((a, b) => {
      const [x, y] = [JSON.stringify(a), JSON.stringify(b)];
      return x < y ? -1 : x > y ? 1 : 0;
    });
  }
  return hasil;
}
