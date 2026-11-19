// The manual-mark actions (R7, R10): every branch of the answer, with the services replaced by fakes. The real rules
// (window, ownership, uniqueness) are tested with the services; this tests who and when come from the server and what
// shape comes back.

import type { KonteksOrg } from "@rangka/aplikasi/pelayan";
import { gagal } from "@rangka/teras";
import { type Db, RalatAkses } from "@rangka/teras/pelayan";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  type BahanManual,
  jawabManual,
  kunciGagalUmum,
  kunciSibuk,
  kunciTiadaAkses,
  petakanHasilManual,
} from "./jawabManual";

const SEKARANG = 1_800_000_000_000;
const ok: KonteksOrg = {
  jenis: "ok",
  pengguna: { id: "aktor", name: "Aktor", email: "aktor@contoh.invalid" },
  organisasi: { id: "org-1", slug: "sk-contoh", nama: "Organisasi Contoh" },
  peranan: "staf",
  tetapan: {} as never,
};

function bahan(sebahagian: Partial<BahanManual> = {}) {
  const tanda = vi.fn<BahanManual["tanda"]>(async () => ({
    ok: true,
    sudahHadir: false,
    pada: SEKARANG,
    status: "hadir",
    dijangka: true,
  }));
  const batal = vi.fn<BahanManual["batal"]>(async () => ({ ok: true }));
  const b: BahanManual = {
    muatKonteks: async () => ok,
    dapatDb: async () => ({}) as Db,
    sekarang: () => SEKARANG,
    tanda,
    batal,
    ...sebahagian,
  };
  return { b, tanda, batal };
}

afterEach(() => vi.restoreAllMocks());

describe("petakanHasilManual", () => {
  it("a success is { ok: true }; a Gagal keeps its own key", () => {
    expect(petakanHasilManual({ ok: true })).toEqual({ ok: true });
    expect(petakanHasilManual(gagal("ralat.hadir.manual.sudahLepas"))).toEqual({
      ok: false,
      kunci: "ralat.hadir.manual.sudahLepas",
    });
  });
});

describe("jawabManual", () => {
  it("tanda: the organisation, the actor and the clock come from the server; the person from the argument", async () => {
    const { b, tanda, batal } = bahan();
    expect(await jawabManual(b, "tanda", "sk-contoh", "s1", "orang")).toEqual({ ok: true });
    expect(tanda).toHaveBeenCalledTimes(1);
    expect(batal).not.toHaveBeenCalled();
    expect(tanda.mock.calls[0]?.[1]).toEqual({
      organisasiId: "org-1",
      aktorId: "aktor",
      sesiId: "s1",
      penggunaId: "orang",
      sekarang: SEKARANG,
    });
  });

  it("an already-marked answer is a success too", async () => {
    const { b } = bahan({ tanda: async () => ({ ok: true, sudahHadir: true, pada: SEKARANG - 5 }) });
    expect(await jawabManual(b, "tanda", "sk-contoh", "s1", "orang")).toEqual({ ok: true });
  });

  it("batal calls the undo and not the mark", async () => {
    const { b, tanda, batal } = bahan();
    expect(await jawabManual(b, "batal", "sk-contoh", "s1", "orang")).toEqual({ ok: true });
    expect(batal).toHaveBeenCalledTimes(1);
    expect(tanda).not.toHaveBeenCalled();
  });

  it("a Gagal of the service becomes its key, for the mark and for the undo", async () => {
    const t = bahan({ tanda: async () => gagal("ralat.hadir.manual.bukanAhli") });
    expect(await jawabManual(t.b, "tanda", "sk-contoh", "s1", "orang")).toEqual({
      ok: false,
      kunci: "ralat.hadir.manual.bukanAhli",
    });
    const u = bahan({ batal: async () => gagal("ralat.hadir.manual.tidakWujud") });
    expect(await jawabManual(u.b, "batal", "sk-contoh", "s1", "orang")).toEqual({
      ok: false,
      kunci: "ralat.hadir.manual.tidakWujud",
    });
  });

  it("RalatAkses becomes the teras no-access key", async () => {
    const { b } = bahan({
      tanda: async () => {
        throw new RalatAkses();
      },
    });
    expect(await jawabManual(b, "tanda", "sk-contoh", "s1", "orang")).toEqual({ ok: false, kunci: kunciTiadaAkses });
  });

  it("a busy database becomes ralat.hadir.sibuk", async () => {
    const { b } = bahan({
      batal: async () => {
        throw new Error("SQLITE_BUSY: database is locked");
      },
    });
    expect(await jawabManual(b, "batal", "sk-contoh", "s1", "orang")).toEqual({ ok: false, kunci: kunciSibuk });
  });

  it("any other failure is the general key and the log holds the error name only", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const { b } = bahan({
      tanda: async () => {
        throw new TypeError("nilai rahsia: orang");
      },
    });
    expect(await jawabManual(b, "tanda", "sk-contoh", "s1", "orang")).toEqual({ ok: false, kunci: kunciGagalUmum });
    expect(JSON.stringify(log.mock.calls)).not.toContain("rahsia");
    expect(JSON.stringify(log.mock.calls)).toContain("TypeError");
  });

  it.each([
    ["not signed in", { jenis: "belum-masuk" } as KonteksOrg],
    ["unknown organisation", { jenis: "tiada-org" } as KonteksOrg],
    [
      "not a member",
      { jenis: "tiada-akses", pengguna: { id: "x", name: "X", email: "x@contoh.invalid" } } as KonteksOrg,
    ],
  ])("%s: no-access key and the services are never called", async (_nama, konteks) => {
    const { b, tanda, batal } = bahan({ muatKonteks: async () => konteks });
    expect(await jawabManual(b, "tanda", "sk-contoh", "s1", "orang")).toEqual({ ok: false, kunci: kunciTiadaAkses });
    expect(await jawabManual(b, "batal", "sk-contoh", "s1", "orang")).toEqual({ ok: false, kunci: kunciTiadaAkses });
    expect(tanda).not.toHaveBeenCalled();
    expect(batal).not.toHaveBeenCalled();
  });

  it("bad arguments are refused before the session is read", async () => {
    const muat = vi.fn(async () => ok);
    const { b, tanda } = bahan({ muatKonteks: muat });
    for (const [slug, sesi, orang] of [
      [42, "s1", "orang"],
      ["Slug Tidak Sah!", "s1", "orang"],
      ["sk-contoh", "", "orang"],
      ["sk-contoh", { $ne: 1 }, "orang"],
      ["sk-contoh", "s1", ""],
      ["sk-contoh", "s1", ["a"]],
    ] as const) {
      expect(await jawabManual(b, "tanda", slug, sesi, orang)).toEqual({ ok: false, kunci: kunciTiadaAkses });
    }
    expect(muat).not.toHaveBeenCalled();
    expect(tanda).not.toHaveBeenCalled();
  });
});
