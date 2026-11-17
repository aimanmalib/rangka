#!/usr/bin/env node
// rangka.mjs: `rangka baharu <nama> [--tajuk-ms "…"] [--tajuk-en "…"] [--kering]`
// Mencipta apps/<nama> daripada packages/penjana/templat (fail *.templat, akhiran dibuang).
// Creates apps/<name> from packages/penjana/templat (*.templat files, suffix dropped).
// Templat disahkan oleh aplikasi yang dijana, bukan oleh lint/typecheck. / The template is verified by the generated apps, not by lint/typecheck.

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";
import {
  akarRepo,
  bacaKonfig,
  bacaPortSedia,
  bacaTemplat,
  folderPenjana,
  RalatAkhiranTemplat,
  senaraiApp,
  tulisPelan,
} from "../src/fail.mjs";
import { isiMesej, portSeterusnya, rancangFail, semakNama, tajukLalai } from "../src/penjana.mjs";

const bahasa = (process.env.LANG ?? "").startsWith("ms") ? "ms" : "en";
const mesej = JSON.parse(await readFile(join(folderPenjana, "mesej", `${bahasa}.json`), "utf8"));

/** @param {string} kunci "a.b" @param {Record<string, string | number>} [nilai] */
function t(kunci, nilai = {}) {
  const teks = kunci.split(".").reduce((o, k) => o?.[k], mesej);
  return isiMesej(String(teks ?? kunci), nilai);
}

/** @param {string} kunci @param {Record<string, string | number>} [nilai] */
function gagal(kunci, nilai) {
  console.error(t(kunci, nilai));
  process.exit(1);
}

/** @type {ReturnType<typeof parseArgs>} */
let hurai;
try {
  hurai = parseArgs({
    allowPositionals: true,
    options: { "tajuk-ms": { type: "string" }, "tajuk-en": { type: "string" }, kering: { type: "boolean" } },
  });
} catch {
  console.error(t("guna"));
  gagal("ralat.pilihan");
}

const [perintah, nama] = hurai.positionals;
if (perintah !== "baharu" || nama === undefined) {
  console.error(t("guna"));
  gagal(perintah === undefined || perintah === "baharu" ? "ralat.pilihan" : "ralat.perintah");
}

const konfig = await bacaKonfig();
const folderApps = join(akarRepo, "apps");
const sedia = await senaraiApp(folderApps);
const kunciRalat = semakNama(nama, { corakNama: konfig.corakNama, namaTerpelihara: konfig.namaTerpelihara, sedia });
if (kunciRalat !== null) gagal(kunciRalat, { nama, corak: konfig.corakNama });

const port = portSeterusnya(await bacaPortSedia(folderApps), konfig.portMula);
const tajukMs = typeof hurai.values["tajuk-ms"] === "string" ? hurai.values["tajuk-ms"] : tajukLalai(nama);
const tajukEn = typeof hurai.values["tajuk-en"] === "string" ? hurai.values["tajuk-en"] : tajukLalai(nama);
/** @type {Awaited<ReturnType<typeof bacaTemplat>>} */
let senaraiTemplat;
try {
  senaraiTemplat = await bacaTemplat(join(folderPenjana, konfig.templat), konfig.akhiranTemplat);
} catch (ralat) {
  if (ralat instanceof RalatAkhiranTemplat) gagal("ralat.tanpaAkhiran", { fail: ralat.fail, akhiran: ralat.akhiran });
  throw ralat;
}
const pelan = rancangFail(senaraiTemplat, {
  NAMA: nama,
  TAJUK_MS: tajukMs,
  TAJUK_EN: tajukEn,
  PORT: port,
});

if (hurai.values.kering === true) {
  console.log(t("kering.tajuk"));
  for (const { laluan } of pelan) console.log(`  apps/${nama}/${laluan}`);
  process.exit(0);
}

try {
  const bilangan = await tulisPelan(join(folderApps, nama), pelan);
  console.log(t("siap", { bilangan, nama }));
} catch (ralat) {
  if (/** @type {NodeJS.ErrnoException} */ (ralat).code === "EEXIST") gagal("ralat.wujud", { nama });
  throw ralat;
}
console.log(t("langkah.tajuk"));
console.log(`  ${t("langkah.pasang")}`);
console.log(`  ${t("langkah.jalan", { nama })}`);
console.log(`  ${t("langkah.port", { port })}`);
