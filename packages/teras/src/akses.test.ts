import { beforeEach, describe, expect, it } from "vitest";
import { pastikanPeranan, perananAhli, RalatAkses } from "./akses";
import type { Db } from "./db/sambung";
import { dbUjian } from "./db/ujian";
import { buatAhli, buatOrg, ID_LUAR, ID_PENGGUNA, ID_PENTADBIR, ID_STAF } from "./ujian/fixture";

// ---------------------------------------------------------------------------
// Fixtures (fictional) — using local org/slug for this test file
// ---------------------------------------------------------------------------

const ID_ORG = "org-sk-cempaka-01";

// ---------------------------------------------------------------------------
// perananAhli
// ---------------------------------------------------------------------------

describe("perananAhli", () => {
  let db: Db;

  beforeEach(async () => {
    db = await dbUjian();
    await buatOrg(db, ID_ORG, "sk-cempaka");
    await buatAhli(db, ID_PENTADBIR, "pentadbir", ID_ORG);
    await buatAhli(db, ID_STAF, "staf", ID_ORG);
    await buatAhli(db, ID_PENGGUNA, "pengguna", ID_ORG);
  });

  it("mengembalikan peranan pentadbir yang betul", async () => {
    const peranan = await perananAhli(db, ID_ORG, ID_PENTADBIR);
    expect(peranan).toBe("pentadbir");
  });

  it("mengembalikan peranan staf yang betul", async () => {
    const peranan = await perananAhli(db, ID_ORG, ID_STAF);
    expect(peranan).toBe("staf");
  });

  it("mengembalikan peranan pengguna yang betul", async () => {
    const peranan = await perananAhli(db, ID_ORG, ID_PENGGUNA);
    expect(peranan).toBe("pengguna");
  });

  it("mengembalikan null untuk bukan ahli", async () => {
    const peranan = await perananAhli(db, ID_ORG, ID_LUAR);
    expect(peranan).toBeNull();
  });

  it("mengembalikan null untuk org tidak wujud", async () => {
    const peranan = await perananAhli(db, "org-tiada", ID_PENTADBIR);
    expect(peranan).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// pastikanPeranan
// ---------------------------------------------------------------------------

describe("pastikanPeranan", () => {
  let db: Db;

  beforeEach(async () => {
    db = await dbUjian();
    await buatOrg(db, ID_ORG, "sk-cempaka");
    await buatAhli(db, ID_PENTADBIR, "pentadbir", ID_ORG);
    await buatAhli(db, ID_STAF, "staf", ID_ORG);
    await buatAhli(db, ID_PENGGUNA, "pengguna", ID_ORG);
  });

  it("pentadbir dibenarkan sebagai pentadbir — mengembalikan peranan", async () => {
    const peranan = await pastikanPeranan(db, ID_ORG, ID_PENTADBIR, ["pentadbir"]);
    expect(peranan).toBe("pentadbir");
  });

  it("staf dibenarkan sebagai staf — mengembalikan peranan", async () => {
    const peranan = await pastikanPeranan(db, ID_ORG, ID_STAF, ["staf"]);
    expect(peranan).toBe("staf");
  });

  it("pelbagai peranan dibenarkan — mengembalikan peranan pengguna", async () => {
    const peranan = await pastikanPeranan(db, ID_ORG, ID_PENGGUNA, ["pentadbir", "staf", "pengguna"]);
    expect(peranan).toBe("pengguna");
  });

  it("staf tidak dibenarkan untuk peranan pentadbir sahaja — lempar RalatAkses", async () => {
    await expect(pastikanPeranan(db, ID_ORG, ID_STAF, ["pentadbir"])).rejects.toBeInstanceOf(RalatAkses);
  });

  it("pengguna tidak dibenarkan untuk pentadbir/staf — lempar RalatAkses", async () => {
    await expect(pastikanPeranan(db, ID_ORG, ID_PENGGUNA, ["pentadbir", "staf"])).rejects.toBeInstanceOf(RalatAkses);
  });

  it("bukan ahli — lempar RalatAkses", async () => {
    await expect(pastikanPeranan(db, ID_ORG, ID_LUAR, ["pentadbir"])).rejects.toBeInstanceOf(RalatAkses);
  });

  it("RalatAkses mempunyai kunci yang betul", async () => {
    let ralat: unknown;
    try {
      await pastikanPeranan(db, ID_ORG, ID_LUAR, ["pentadbir"]);
    } catch (e) {
      ralat = e;
    }
    expect(ralat).toBeInstanceOf(RalatAkses);
    expect((ralat as RalatAkses).kunci).toBe("ralat.tiadaAkses");
  });
});

// ---------------------------------------------------------------------------
// RalatAkses
// ---------------------------------------------------------------------------

describe("RalatAkses", () => {
  it("adalah instance Error", () => {
    const ralat = new RalatAkses();
    expect(ralat).toBeInstanceOf(Error);
  });

  it("mempunyai name RalatAkses", () => {
    const ralat = new RalatAkses();
    expect(ralat.name).toBe("RalatAkses");
  });

  it("mempunyai kunci tetap ralat.tiadaAkses", () => {
    const ralat = new RalatAkses();
    expect(ralat.kunci).toBe("ralat.tiadaAkses");
  });
});
