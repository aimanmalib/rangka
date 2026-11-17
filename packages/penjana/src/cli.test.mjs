import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { akarRepo, folderPenjana } from "./fail.mjs";

const bin = join(folderPenjana, "bin", "rangka.mjs");

/** @param {string[]} args @param {string} lang */
function jalan(args, lang) {
  return spawnSync(process.execPath, [bin, ...args], { encoding: "utf8", env: { ...process.env, LANG: lang } });
}

describe("CLI rangka baharu", () => {
  it("nama terpelihara: keluar 1 dengan mesej mengikut LANG", () => {
    const ms = jalan(["baharu", "laman"], "ms_MY.UTF-8");
    const en = jalan(["baharu", "laman"], "en_US.UTF-8");
    expect(ms.status).toBe(1);
    expect(en.status).toBe(1);
    expect(ms.stderr).toContain("laman");
    expect(ms.stderr).not.toBe(en.stderr);
  });

  it("nama tidak sah dan perintah salah: keluar 1", () => {
    expect(jalan(["baharu", "Salah"], "en").status).toBe(1);
    expect(jalan(["lain", "x"], "en").status).toBe(1);
    expect(jalan([], "en").status).toBe(1);
  });

  it("--kering: keluar 0, senarai laluan, tiada folder dicipta", () => {
    const nama = "ujian-kering-penjana";
    const hasil = jalan(["baharu", nama, "--kering"], "en");
    expect(hasil.status).toBe(0);
    expect(hasil.stdout).toContain(`apps/${nama}/package.json`);
    expect(existsSync(join(akarRepo, "apps", nama))).toBe(false);
  });

  it("--kering: tiada laluan berakhir .templat dan fail wajib dirancang", () => {
    const hasil = jalan(["baharu", "ujian-kering-penjana", "--kering"], "en");
    expect(hasil.status).toBe(0);
    expect(hasil.stdout).not.toContain(".templat");
    expect(hasil.stdout).toContain("src/app/[locale]/page.tsx");
  });
});
