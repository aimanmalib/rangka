/**
 * semak-sihat.test.mjs — the Dockerfile HEALTHCHECK follows the host policy for web containers (D121).
 * Reads the one HEALTHCHECK, checks its flags, then runs its node probe against a stub server on a random port.
 */

import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const akar = join(dirname(fileURLToPath(import.meta.url)), "..");
const teks = readFileSync(join(akar, "Dockerfile"), "utf8").replace(/\\\n/g, " ");
const barisHc = teks.split("\n").filter((b) => b.trim().toUpperCase().startsWith("HEALTHCHECK"));
const hc = barisHc[0] ?? "";

/** Duration flag in seconds (Docker units ms, s, m). */
function saat(nama) {
  const m = hc.match(new RegExp(`--${nama}=(\\d+)(ms|s|m)?\\b`));
  if (!m) return undefined;
  const n = Number(m[1]);
  return m[2] === "ms" ? n / 1000 : m[2] === "m" ? n * 60 : n;
}

/** JS passed to `node -e` in the exec-form CMD. */
function skripProbe() {
  const cmd = JSON.parse(hc.slice(hc.indexOf("CMD") + 3).trim());
  expect(cmd.slice(0, 2)).toEqual(["node", "-e"]);
  return cmd[2];
}

describe("Dockerfile HEALTHCHECK flags", () => {
  it("has exactly one HEALTHCHECK", () => {
    expect(barisHc).toHaveLength(1);
  });

  it("probes every 120 s with retries 1..3 and a timeout of at most 10 s", () => {
    expect(saat("interval")).toBe(120);
    const retries = Number(hc.match(/--retries=(\d+)/)?.[1]);
    expect(retries).toBeGreaterThanOrEqual(1);
    expect(retries).toBeLessThanOrEqual(3);
    expect(saat("timeout")).toBeGreaterThan(0);
    expect(saat("timeout")).toBeLessThanOrEqual(10);
  });

  it("probes fast while starting: start-period >= 30 s and start-interval in (0, 3] s", () => {
    expect(saat("start-period")).toBeGreaterThanOrEqual(30);
    expect(saat("start-interval")).toBeGreaterThan(0);
    expect(saat("start-interval")).toBeLessThanOrEqual(3);
  });

  it("uses node:http, not fetch", () => {
    const js = skripProbe();
    expect(js).not.toContain("fetch(");
    expect(js).toMatch(/require\('http'\)\.get\(/);
    expect(js).toContain("http://127.0.0.1:3000/en");
  });
});

describe("HEALTHCHECK probe against a stub server", () => {
  let pelayan;
  let port;
  let jawapan = { kod: 200, lokasi: undefined };

  beforeAll(async () => {
    pelayan = createServer((req, res) => {
      const kepala = jawapan.lokasi ? { location: jawapan.lokasi } : {};
      res.writeHead(req.url === "/en" ? jawapan.kod : 404, kepala);
      res.end("ok");
    });
    await new Promise((sedia) => pelayan.listen(0, "127.0.0.1", sedia));
    port = pelayan.address().port;
  });

  afterAll(async () => {
    await new Promise((siap) => pelayan.close(siap));
  });

  /** Runs the probe with port 3000 swapped for `p`; async so the stub server can answer. */
  function jalan(p) {
    const js = skripProbe().replace("127.0.0.1:3000", `127.0.0.1:${p}`);
    return new Promise((sedia) => {
      const anak = spawn(process.execPath, ["-e", js], { stdio: "ignore" });
      const tamat = setTimeout(() => anak.kill("SIGKILL"), 5000);
      anak.on("exit", (kod) => {
        clearTimeout(tamat);
        sedia(kod);
      });
    });
  }

  it("exits 0 on 200", async () => {
    jawapan = { kod: 200 };
    expect(await jalan(port)).toBe(0);
  });

  it("exits 1 on 500", async () => {
    jawapan = { kod: 500 };
    expect(await jalan(port)).toBe(1);
  });

  it("exits 1 on a 307 redirect (node:http does not follow it)", async () => {
    jawapan = { kod: 307, lokasi: `http://127.0.0.1:${port}/ms` };
    expect(await jalan(port)).toBe(1);
  });

  it("exits 1 when nothing listens on the port", async () => {
    const kosong = createServer();
    await new Promise((sedia) => kosong.listen(0, "127.0.0.1", sedia));
    const portTutup = kosong.address().port;
    await new Promise((siap) => kosong.close(siap));
    expect(await jalan(portTutup)).toBe(1);
  });
});
