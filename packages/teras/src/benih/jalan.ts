import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ciptaAuth } from "../auth/ciptaAuth";
import { migrasiDb, sambungDb } from "../db/sambung";
import { kataLaluanBenih, semai, skemaBenih } from "./benih";

// Dev-only constant — must be >= 32 chars
const RAHSIA_UJIAN = "dev-secret-rangka-2026-demo-00000000000000000000";

async function main() {
  // Resolve paths relative to this file's location
  const thisDir = dirname(fileURLToPath(import.meta.url));
  const repoRoot = join(thisDir, "..", "..", "..", "..");
  const stateDir = join(repoRoot, "state");
  const migrasiDir = join(repoRoot, "packages", "teras", "drizzle");

  // Create state directory
  mkdirSync(stateDir, { recursive: true });

  // Resolve database URL and secret
  const dbUrl = process.env.RANGKA_DB_URL ?? `file:${join(stateDir, "rangka.db")}`;
  const rahsia = process.env.BETTER_AUTH_SECRET ?? RAHSIA_UJIAN;

  // Load and validate benih.json
  const benihPath = join(repoRoot, "packages", "teras", "benih.json");
  let dataBenih: unknown;
  try {
    const benihRaw = readFileSync(benihPath, "utf-8");
    dataBenih = JSON.parse(benihRaw);
  } catch (err) {
    console.error(`Ralat: Tidak dapat membaca benih.json: ${(err as Error).message}`);
    process.exit(1);
  }

  // Validate schema
  const hasilPengesahan = skemaBenih.safeParse(dataBenih);
  if (!hasilPengesahan.success) {
    console.error(`Ralat: benih.json tidak sah: ${hasilPengesahan.error.issues[0]?.message}`);
    process.exit(1);
  }

  try {
    // Connect and migrate
    const db = await sambungDb(dbUrl);
    await migrasiDb(db, migrasiDir);

    // Create auth instance
    const auth = ciptaAuth(db, {
      rahsia,
      urlAsas: process.env.RANGKA_ASAL ?? "http://localhost:3000",
      daftarAwam: true, // private instance of the seed: it creates accounts on the server, never via the HTTP endpoint
    });

    // Seed data
    // Production sets RANGKA_KATA_BENIH in the server secrets file; the benih.json password is public and for a
    // developer machine only.
    const hasil = await semai(db, auth, hasilPengesahan.data, {
      kataLaluan: kataLaluanBenih(hasilPengesahan.data),
    });

    // Print summary (counts only, never a password)
    console.log(
      `Benih ditanam: ${hasil.organisasi} organisasi, ${hasil.pengguna} pengguna, ${hasil.ahli} ahli, ${hasil.kataDitukar} kata laluan ditukar.`,
    );
    process.exit(0);
  } catch (err) {
    console.error(`Ralat: ${(err as Error).message}`);
    process.exit(1);
  }
}

main();
