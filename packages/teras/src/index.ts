// packages/teras/src/index.ts
// BROWSER-SAFE exports only.
// DB, auth, audit, and settings services are in ./pelayan.ts (server-only).
// This file is imported by client components (e.g. apps/laman/src/i18n/routing.ts).

// ---------------------------------------------------------------------------
// i18n
// ---------------------------------------------------------------------------

export type { Lokaliti } from "./i18n";
export { isLokaliti, lokaliti, lokalitiLalai } from "./i18n";

// ---------------------------------------------------------------------------
// Roles
// ---------------------------------------------------------------------------

export type { Peranan } from "./peranan";
export { isPeranan, peranan, slugSah } from "./peranan";

// ---------------------------------------------------------------------------
// Settings schema (no DB — schema and defaults only)
// ---------------------------------------------------------------------------

export type { HariMinggu, Tetapan } from "./tetapan/skema";
export { hariMinggu, skemaTetapan, tetapanLalai } from "./tetapan/skema";

// ---------------------------------------------------------------------------
// Generic parts of an app's own settings service (pure; shared by Tempah and Hadir)
// ---------------------------------------------------------------------------

export type { BezaTetapan, RalatTetapan, SkemaSemak } from "./tetapan/aplikasi";
export { bezaTetapan, gabungDenganLalai, ralatDariIsu } from "./tetapan/aplikasi";

// ---------------------------------------------------------------------------
// Service results (pure: failed-call shape and driver error matchers)
// ---------------------------------------------------------------------------

export type { Gagal, ParamRalat } from "./hasil";
export { adalahRalatSibuk, gagal, teksRalat } from "./hasil";

// ---------------------------------------------------------------------------
// Settings form readers and field-error helpers (pure; shared by Tempah and Hadir)
// ---------------------------------------------------------------------------

export type {
  Badan,
  BarisBerlabel,
  HasilBarisBerlabel,
  NilaiRalat,
  PetaMedan,
  PilihanBarisBerlabel,
  RalatBorang,
} from "./borang";
export {
  bacaBarisBerlabel,
  badanDari,
  kotakTanda,
  nomborKetat,
  paramRalat,
  petaRalat,
  ralatMedan,
  ralatTiadaAkses,
  ralatUnik,
  slugKunci,
  teksPangkas,
  turunSemuaKunci,
} from "./borang";

// ---------------------------------------------------------------------------
// QR code as SVG (pure, no network; shared by Tempah and Hadir)
// ---------------------------------------------------------------------------

export type { ArasEcc, PilihanQr } from "./qr";
export { arasEcc, matriksQr, svgQr } from "./qr";

// ---------------------------------------------------------------------------
// CSV text for report exports (pure; shared by Tempah and Hadir)
// ---------------------------------------------------------------------------

export type { NilaiSel } from "./csv";
export { janaCsv, selCsv } from "./csv";

// ---------------------------------------------------------------------------
// Text helpers (pure; shared by Tempah and Hadir)
// ---------------------------------------------------------------------------

export { panjangAksara } from "./teks";

// ---------------------------------------------------------------------------
// URL origin check for absolute links (pure; shared by Tempah and Hadir)
// ---------------------------------------------------------------------------

export { asalHttp } from "./url";

// ---------------------------------------------------------------------------
// Demo tenants (pure: slug, time shift, client address; no DB)
// ---------------------------------------------------------------------------

export { anjakHariTempatan, anjakMs, hariPenuh } from "./demo/anjak";
export { cidrSah, dalamCidr, ipKlien, ipSah, peerDariXff } from "./demo/ip";
export { base32, panjangBase32, slugDemo } from "./demo/slug";

// ---------------------------------------------------------------------------
// Dates (pure, zone-aware helpers shared by laman, Tempah and Hadir)
// ---------------------------------------------------------------------------

export type { JulatHari } from "./waktu/hari";
export { julatHari } from "./waktu/hari";
export { tahunBulan, tambahHari, tarikhDiZon, tarikhPendek } from "./waktu/tarikh";
export type { JenisTempoh, Tempoh } from "./waktu/tempoh";
export { jenisTempoh, tarikhDalamHad, tempohLaporan, tempohSebelum, tempohSelepas } from "./waktu/tempoh";
export {
  formatPeratus,
  formatTempoh,
  lebarBar,
  pautanLaporan,
  satuNilai,
  tarikhLaporanDipilih,
  tempohDipilih,
} from "./waktu/tempohPaparan";
export type { BacaanTempatan } from "./waktu/zon";
export {
  bacaanTempatan,
  hariMingguTarikh,
  julatTanpaUbahJam,
  minitDariJam,
  ofsetZon,
  tarikhSah,
  tempatanKeUtc,
} from "./waktu/zon";
