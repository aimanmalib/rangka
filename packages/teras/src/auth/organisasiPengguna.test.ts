import { beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../db/sambung";
import { dbUjian } from "../db/ujian";
import { buatAhli, buatOrg, ID_LUAR, ID_PENGGUNA } from "../ujian/fixture";
import { organisasiPengguna } from "./organisasiPengguna";

const ID_ORG_A = "org-sk-cempaka-01";
const ID_ORG_B = "org-kedai-maju-01";
const ID_ORG_C = "org-pusat-tuisyen-01";

describe("organisasiPengguna", () => {
  let db: Db;

  beforeEach(async () => {
    db = await dbUjian();
    await buatOrg(db, ID_ORG_A, "sk-cempaka", "SK Taman Seri Cempaka");
    await buatOrg(db, ID_ORG_B, "kedai-maju", "Kedai Maju");
  });

  it("returns one row with the right role for the one organisation the user belongs to", async () => {
    await buatAhli(db, ID_PENGGUNA, "staf", ID_ORG_A);
    const hasil = await organisasiPengguna(db, ID_PENGGUNA);
    expect(hasil).toEqual([{ slug: "sk-cempaka", nama: "SK Taman Seri Cempaka", peranan: "staf" }]);
  });

  it("returns [] for a user who is not a member of any organisation", async () => {
    await buatAhli(db, ID_PENGGUNA, "pentadbir", ID_ORG_A);
    expect(await organisasiPengguna(db, ID_LUAR)).toEqual([]);
  });

  it("orders by name, ignoring case, and keeps each role per organisation", async () => {
    await buatOrg(db, ID_ORG_C, "pusat-tuisyen", "alfa tuisyen");
    await buatAhli(db, ID_PENGGUNA, "pengguna", ID_ORG_A);
    await buatAhli(db, ID_PENGGUNA, "pentadbir", ID_ORG_B);
    await buatAhli(db, ID_PENGGUNA, "staf", ID_ORG_C);
    const hasil = await organisasiPengguna(db, ID_PENGGUNA);
    expect(hasil.map((o) => o.nama)).toEqual(["alfa tuisyen", "Kedai Maju", "SK Taman Seri Cempaka"]);
    expect(hasil.map((o) => o.peranan)).toEqual(["staf", "pentadbir", "pengguna"]);
  });
});
