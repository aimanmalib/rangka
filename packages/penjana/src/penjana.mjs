// penjana.mjs: fungsi tulen penjana aplikasi (tiada akses fail). / Pure functions of the app generator (no file access).

/** @typedef {{ laluan: string, kandungan: string }} FailTemplat */
/** @typedef {{ NAMA: string, TAJUK_MS: string, TAJUK_EN: string, PORT: number | string }} Ganti */

/**
 * Semak nama aplikasi. Pulangkan null jika sah, atau kunci mesej ralat.
 * Check an app name. Returns null when valid, otherwise a message key.
 *
 * @param {string} nama
 * @param {{ corakNama: string, namaTerpelihara: string[], sedia: string[] }} pilihan
 * @returns {"ralat.nama" | "ralat.terpelihara" | "ralat.wujud" | null}
 */
export function semakNama(nama, { corakNama, namaTerpelihara, sedia }) {
  if (!new RegExp(corakNama).test(nama)) return "ralat.nama";
  if (namaTerpelihara.includes(nama)) return "ralat.terpelihara";
  if (sedia.includes(nama)) return "ralat.wujud";
  return null;
}

/**
 * Port bebas terkecil yang >= portMula. / Smallest free port that is >= portMula.
 *
 * @param {number[]} portSedia
 * @param {number} portMula
 * @returns {number}
 */
export function portSeterusnya(portSedia, portMula) {
  const diguna = new Set(portSedia);
  let port = portMula;
  while (diguna.has(port)) port += 1;
  return port;
}

const TOKEN = /__(NAMA|TAJUK_MS|TAJUK_EN|PORT)__/g;

/**
 * Ganti setiap token dalam satu pas, jadi nilai ganti tidak diganti semula.
 * Replace every token in a single pass, so replacement values are never re-expanded.
 *
 * @param {string} teks
 * @param {Ganti} ganti
 * @returns {string}
 */
export function isiTemplat(teks, ganti) {
  return teks.replace(TOKEN, (_padan, kunci) => String(ganti[/** @type {keyof Ganti} */ (kunci)]));
}

/**
 * Nilai ganti yang selamat di dalam rentetan JSON (petikan, garis baharu).
 * Replacement values that are safe inside a JSON string (quotes, newlines).
 *
 * @param {Ganti} ganti
 * @returns {Ganti}
 */
function gantiJson(ganti) {
  /** @param {string | number} nilai */
  const lari = (nilai) => JSON.stringify(String(nilai)).slice(1, -1);
  return {
    NAMA: lari(ganti.NAMA),
    TAJUK_MS: lari(ganti.TAJUK_MS),
    TAJUK_EN: lari(ganti.TAJUK_EN),
    PORT: lari(ganti.PORT),
  };
}

/**
 * Pelan fail: token diganti dalam laluan dan kandungan, laluan disusun.
 * Fail .json menerima nilai yang dilarikan supaya tajuk dengan petikan tidak merosakkan JSON.
 * File plan: tokens replaced in path and content, paths sorted.
 * .json files get escaped values so a title with quotes cannot break the JSON.
 *
 * @param {FailTemplat[]} senaraiTemplat
 * @param {Ganti} ganti
 * @returns {FailTemplat[]}
 */
export function rancangFail(senaraiTemplat, ganti) {
  const untukJson = gantiJson(ganti);
  return senaraiTemplat
    .map(({ laluan, kandungan }) => ({
      laluan: isiTemplat(laluan, ganti),
      kandungan: isiTemplat(kandungan, laluan.endsWith(".json") ? untukJson : ganti),
    }))
    .sort((a, b) => (a.laluan < b.laluan ? -1 : a.laluan > b.laluan ? 1 : 0));
}

/**
 * Gantikan {kunci} dalam mesej CLI. / Replace {key} in a CLI message.
 *
 * @param {string} mesej
 * @param {Record<string, string | number>} nilai
 * @returns {string}
 */
export function isiMesej(mesej, nilai) {
  return mesej.replace(/\{(\w+)\}/g, (padan, kunci) => (kunci in nilai ? String(nilai[kunci]) : padan));
}

/**
 * Tajuk lalai daripada nama: huruf pertama besar. / Default title from the name: first letter upper case.
 *
 * @param {string} nama
 * @returns {string}
 */
export function tajukLalai(nama) {
  return nama.charAt(0).toUpperCase() + nama.slice(1);
}
