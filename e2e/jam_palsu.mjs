// Test-only clock shim for e2e/laluan_juri.py --sabtu (never loaded by the apps or the images).
// Start a dev server with NODE_OPTIONS="--import <repo>/e2e/jam_palsu.mjs" RANGKA_JAM_PALSU=<ISO instant>: every
// `new Date()` and `Date.now()` in that process (and its workers) then reads RANGKA_JAM_PALSU plus the real time elapsed
// since start, so a demo copy made in the browser is "made" on that instant. Unset or invalid = the real clock.

const sasaran = Date.parse(process.env.RANGKA_JAM_PALSU ?? "");

if (!Number.isNaN(sasaran)) {
  const DateAsal = Date;
  const beza = sasaran - DateAsal.now();
  // A plain function, not a subclass: some runtimes copy `Date` into sandboxes and lose inherited statics.
  function DatePalsu(...hujah) {
    if (!new.target) return new DateAsal(DateAsal.now() + beza).toString();
    return hujah.length === 0 ? new DateAsal(DateAsal.now() + beza) : new DateAsal(...hujah);
  }
  DatePalsu.prototype = DateAsal.prototype;
  DatePalsu.parse = DateAsal.parse;
  DatePalsu.UTC = DateAsal.UTC;
  DatePalsu.now = () => DateAsal.now() + beza;
  globalThis.Date = DatePalsu;
}
