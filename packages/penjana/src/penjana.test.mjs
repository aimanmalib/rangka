import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { bacaKonfig, bacaTemplat, folderPenjana } from "./fail.mjs";
import { isiMesej, isiTemplat, portSeterusnya, rancangFail, semakNama, tajukLalai } from "./penjana.mjs";

const pilihan = {
  corakNama: "^[a-z][a-z0-9-]{1,29}$",
  namaTerpelihara: ["laman", "ui"],
  sedia: ["kedai"],
};

const ganti = { NAMA: "contoh", TAJUK_MS: "Contoh BM", TAJUK_EN: "Example EN", PORT: 3999 };

/** @param {string} teks @returns {string[]} */
function kunciRata(teks, awalan = "") {
  /** @type {string[]} */
  const hasil = [];
  const objek = JSON.parse(teks);
  /** @param {Record<string, unknown>} o @param {string} a */
  const jalan = (o, a) => {
    for (const [k, v] of Object.entries(o)) {
      if (typeof v === "object" && v !== null) jalan(/** @type {Record<string, unknown>} */ (v), `${a}${k}.`);
      else hasil.push(`${a}${k}`);
    }
  };
  jalan(objek, awalan);
  return hasil.sort();
}

describe("semakNama", () => {
  it("menerima nama yang sah", () => {
    expect(semakNama("tempah", pilihan)).toBeNull();
  });

  it("menolak huruf besar, bermula nombor dan terlalu pendek", () => {
    expect(semakNama("Tempah", pilihan)).toBe("ralat.nama");
    expect(semakNama("1abc", pilihan)).toBe("ralat.nama");
    expect(semakNama("a", pilihan)).toBe("ralat.nama");
  });

  it("menolak nama terpelihara dan nama yang sudah wujud", () => {
    expect(semakNama("laman", pilihan)).toBe("ralat.terpelihara");
    expect(semakNama("kedai", pilihan)).toBe("ralat.wujud");
  });
});

describe("portSeterusnya", () => {
  it("memberi port bebas terkecil >= portMula", () => {
    expect(portSeterusnya([3100, 3101], 3101)).toBe(3102);
    expect(portSeterusnya([], 3101)).toBe(3101);
    expect(portSeterusnya([3101, 3103], 3101)).toBe(3102);
  });
});

describe("isiTemplat dan rancangFail", () => {
  it("mengganti semua token dalam satu pas", () => {
    expect(isiTemplat("__NAMA__ __NAMA__ -p __PORT__", ganti)).toBe("contoh contoh -p 3999");
    const jahat = { ...ganti, TAJUK_MS: "__PORT__ $&" };
    expect(isiTemplat("__TAJUK_MS__", jahat)).toBe("__PORT__ $&");
  });

  it("mengganti token dalam laluan dan kandungan, laluan disusun", () => {
    const pelan = rancangFail(
      [
        { laluan: "z/__NAMA__.txt", kandungan: "port __PORT__" },
        { laluan: "a/fail.txt", kandungan: "__TAJUK_MS__ / __TAJUK_EN__" },
      ],
      ganti,
    );
    expect(pelan).toEqual([
      { laluan: "a/fail.txt", kandungan: "Contoh BM / Example EN" },
      { laluan: "z/contoh.txt", kandungan: "port 3999" },
    ]);
  });

  it("melarikan petikan dalam fail .json supaya JSON kekal sah", () => {
    const [fail] = rancangFail([{ laluan: "x.json", kandungan: '{"t": "__TAJUK_EN__"}' }], {
      ...ganti,
      TAJUK_EN: 'Kedai "Ali"',
    });
    expect(JSON.parse(fail?.kandungan ?? "").t).toBe('Kedai "Ali"');
  });

  it("isiMesej dan tajukLalai", () => {
    expect(isiMesej("a {x} b {y}", { x: 1 })).toBe("a 1 b {y}");
    expect(tajukLalai("tempah")).toBe("Tempah");
  });
});

describe("templat sebenar", () => {
  async function pelanContoh() {
    const konfig = await bacaKonfig();
    const templat = await bacaTemplat(join(folderPenjana, konfig.templat));
    return rancangFail(templat, ganti);
  }

  it("tiada token __ tertinggal dalam laluan atau kandungan", async () => {
    for (const { laluan, kandungan } of await pelanContoh()) {
      expect(laluan, laluan).not.toMatch(/__[A-Z_]+__/);
      expect(kandungan, laluan).not.toMatch(/__[A-Z_]+__/);
    }
  });

  it("mengandungi fail wajib", async () => {
    const laluan = (await pelanContoh()).map((f) => f.laluan);
    for (const wajib of [
      "package.json",
      "konfig.json",
      "mesej/ms.json",
      "mesej/en.json",
      "src/app/[locale]/page.tsx",
    ]) {
      expect(laluan).toContain(wajib);
    }
  });

  it("ms.json dan en.json mempunyai kunci yang sama dan tiada nilai kosong", async () => {
    const pelan = await pelanContoh();
    const ambil = (/** @type {string} */ l) => pelan.find((f) => f.laluan === l)?.kandungan ?? "";
    const ms = ambil("mesej/ms.json");
    const en = ambil("mesej/en.json");
    expect(kunciRata(ms).length).toBeGreaterThan(0);
    expect(kunciRata(ms)).toEqual(kunciRata(en));
    for (const teks of [ms, en]) {
      expect(teks).not.toMatch(/:\s*""/);
    }
  });

  it("konfig.json hasil rancangan ada medan wajib dan nilai ganti", async () => {
    const pelan = await pelanContoh();
    const konfig = JSON.parse(pelan.find((f) => f.laluan === "konfig.json")?.kandungan ?? "");
    expect(konfig.nama).toBe(ganti.NAMA);
    expect(["ms", "en"]).toContain(konfig.lokaliti.lalai);
    expect(konfig.pwa.nama).toBe(ganti.TAJUK_MS);
    expect(konfig.pwa.keterangan.ms).toContain(ganti.TAJUK_MS);
    expect(konfig.pwa.keterangan.en).toContain(ganti.TAJUK_EN);
    expect(konfig.pwa.warnaTema).toMatch(/^#[0-9A-Fa-f]{6}$/);
    expect(konfig.pwa.warnaLatar).toMatch(/^#[0-9A-Fa-f]{6}$/);
    expect(typeof konfig.pengepala.noindex).toBe("boolean");
    expect(konfig.tetapan).toEqual({});
  });

  it("package.json hasil rancangan guna port dan nama yang diganti", async () => {
    const pelan = await pelanContoh();
    const pkg = JSON.parse(pelan.find((f) => f.laluan === "package.json")?.kandungan ?? "");
    expect(pkg.name).toBe(`@rangka/${ganti.NAMA}`);
    expect(pkg.scripts.dev).toBe(`next dev -p ${ganti.PORT}`);
  });
});
