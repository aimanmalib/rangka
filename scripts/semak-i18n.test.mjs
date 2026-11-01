/**
 * semak-i18n.test.mjs — ujian vitest untuk semak(akar).
 *
 * Semua lekapan dibuat dalam direktori sementara (mkdtempSync) — tiada fail
 * repo sebenar disentuh.
 */

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { semak } from "./semak-i18n.mjs";

// ---------------------------------------------------------------------------
// Pembantu lekapan
// ---------------------------------------------------------------------------

/** Buat pasangan ms.json + en.json dengan kandungan yang diberikan. */
function buatPasangan(dir, subfolder, ms, en) {
  const folder = subfolder ? join(dir, subfolder) : dir;
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, "ms.json"), JSON.stringify(ms), "utf8");
  writeFileSync(join(folder, "en.json"), JSON.stringify(en), "utf8");
}

// ---------------------------------------------------------------------------
// Persediaan / pembersihan
// ---------------------------------------------------------------------------

let tmpDir;

beforeEach(() => {
  tmpDir = mkdtempSync(join(tmpdir(), "semak-i18n-ujian-"));
});

afterEach(() => {
  rmSync(tmpDir, { recursive: true, force: true });
});

// ---------------------------------------------------------------------------
// Kes ujian
// ---------------------------------------------------------------------------

describe("semak()", () => {
  it("pasangan sepadan tiada masalah", async () => {
    buatPasangan(tmpDir, "mesej", { salam: "Hai" }, { salam: "Hello" });
    const { masalah, bilPasangan } = await semak(tmpDir);
    expect(bilPasangan).toBe(1);
    expect(masalah).toHaveLength(0);
  });

  it("kunci tiada dalam en", async () => {
    buatPasangan(tmpDir, "mesej", { salam: "Hai", nama: "Rangka" }, { salam: "Hello" });
    const { masalah } = await semak(tmpDir);
    expect(masalah).toHaveLength(1);
    expect(masalah[0].kunci).toBe("nama");
    expect(masalah[0].jenis).toBe("tiada-dalam-en");
  });

  it("kunci tiada dalam ms", async () => {
    buatPasangan(tmpDir, "mesej", { salam: "Hai" }, { salam: "Hello", title: "Rangka" });
    const { masalah } = await semak(tmpDir);
    expect(masalah).toHaveLength(1);
    expect(masalah[0].kunci).toBe("title");
    expect(masalah[0].jenis).toBe("tiada-dalam-ms");
  });

  it("kunci bersarang diratakan dengan titik", async () => {
    buatPasangan(
      tmpDir,
      "mesej",
      { laman: { tajuk: "Laman", keterangan: "Penerangan" } },
      { laman: { tajuk: "Page" } }, // keterangan tiada dalam en
    );
    const { masalah } = await semak(tmpDir);
    expect(masalah).toHaveLength(1);
    expect(masalah[0].kunci).toBe("laman.keterangan");
    expect(masalah[0].jenis).toBe("tiada-dalam-en");
  });

  it("nilai kosong dikesan", async () => {
    buatPasangan(tmpDir, "mesej", { salam: "Hai" }, { salam: "   " }); // en kosong
    const { masalah } = await semak(tmpDir);
    expect(masalah).toHaveLength(1);
    expect(masalah[0].kunci).toBe("salam");
    expect(masalah[0].jenis).toBe("kosong");
  });

  it("JSON rosak dilaporkan", async () => {
    mkdirSync(join(tmpDir, "mesej"), { recursive: true });
    writeFileSync(join(tmpDir, "mesej", "ms.json"), "{ tidak sah }", "utf8");
    writeFileSync(join(tmpDir, "mesej", "en.json"), JSON.stringify({ salam: "Hello" }), "utf8");
    const { masalah } = await semak(tmpDir);
    expect(masalah).toHaveLength(1);
    expect(masalah[0].jenis).toBe("json-rosak");
    expect(masalah[0].fail).toMatch(/ms\.json/);
  });

  it("node_modules dilangkau", async () => {
    // Pasangan sah di luar node_modules
    buatPasangan(tmpDir, "mesej", { salam: "Hai" }, { salam: "Hello" });
    // Pasangan rosak dalam node_modules — mesti dilangkau
    buatPasangan(
      tmpDir,
      "node_modules/sesuatu-pakej/mesej",
      { rosak: "Ya" },
      { salah: "Tidak" }, // kunci berbeza
    );
    const { masalah, bilPasangan } = await semak(tmpDir);
    expect(bilPasangan).toBe(1); // hanya satu pasangan dikira
    expect(masalah).toHaveLength(0);
  });

  it("mengembalikan tiada masalah apabila tiada pasangan", async () => {
    // tmpDir kosong — tiada ms.json / en.json
    const { masalah, bilPasangan } = await semak(tmpDir);
    expect(bilPasangan).toBe(0);
    expect(masalah).toHaveLength(0);
  });
});
