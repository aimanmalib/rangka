// packages/teras/src/pelayan.ts
// SERVER-ONLY — this file imports database and auth code.
// Do NOT import from client components or packages/teras/src/index.ts.
// Import as "@rangka/teras/pelayan" in server code.

// ---------------------------------------------------------------------------
// Database
// ---------------------------------------------------------------------------

export type { Db } from "./db/sambung";
export { masaTungguSibukMsLalai, migrasiDb, sambungDb } from "./db/sambung";
export * as skema from "./db/skema";

// ---------------------------------------------------------------------------
// Access control
// ---------------------------------------------------------------------------

export { pastikanDibenarkan, pastikanPeranan, perananAhli, RalatAkses } from "./akses";
export { jagaAkses } from "./borangAkses";

// ---------------------------------------------------------------------------
// Audit log
// ---------------------------------------------------------------------------

export type { MasukAudit } from "./audit";
export { catatAudit, senaraiAudit } from "./audit";

// ---------------------------------------------------------------------------
// Settings (server operations — read/write with DB)
// ---------------------------------------------------------------------------

export type { HasilSimpan, RalatMedan } from "./tetapan/servis";
export { bacaTetapan, simpanTetapan } from "./tetapan/servis";

// ---------------------------------------------------------------------------
// Demo tenants (clone of the template; spec `demo`)
// ---------------------------------------------------------------------------

export type { HasilBersihLuput, HasilBersihSemua, SebabBersih } from "./demo/bersih";
export { bersihLuput, bersihLuputTx, bersihSemua } from "./demo/bersih";
export type { HasilHad, HasilPenuh, PilihanSemakHad } from "./demo/had";
export { semakHad, semakPenuh } from "./demo/had";
export { kunciHad, minitTinggal, tetingkapHad } from "./demo/hadMurni";
export type { BahagianDemoAplikasi, HasilKlon, KonteksKlon, PilihanKlon, TxDemo } from "./demo/klon";
export { klonDalamTx, klonTenan } from "./demo/klon";
export type { HasilTenanBaharu, PilihanTenanBaharu, TenanDemo } from "./demo/mulaDb";
export {
  cariTemplat,
  cariTenanHidup,
  catatMulaDemo,
  mulaTenanBaharu,
  pilihPenggunaDemo,
  RalatTemplatDemo,
  tenanDemoLuput,
} from "./demo/mulaDb";
export { semaiTerasPenuh } from "./demo/semaiTeras";
export type { HasilSetSemula, PilihanSetSemula, TemplatDemo } from "./demo/setSemula";
export { setSemulaDemo } from "./demo/setSemula";

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

export type { Auth, PilihanAuth } from "./auth/ciptaAuth";
export { ciptaAuth } from "./auth/ciptaAuth";

// ---------------------------------------------------------------------------
// Role guard
// ---------------------------------------------------------------------------

export type { OrganisasiPengguna } from "./auth/organisasiPengguna";
export { organisasiPengguna } from "./auth/organisasiPengguna";
export type { HasilPengawal } from "./auth/pengawal";
export { organisasiIkutSlug, pengawalPeranan } from "./auth/pengawal";
