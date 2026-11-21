// Test-only entry `@rangka/teras/ujian/demo`: generators and the template fixture of the demo feature.

// Not in `pelayan.ts`: `semaiTeras.ts` is seed-only code (it pulls in the whole seed and `benih.json`).
export { semaiTerasPenuh } from "../semaiTeras";
export { bahagianUji, buatTenanUji, tambahLogin, tebukTeras } from "./bersihUjian";
export { orgIkutSlugUji, tandaDemoIkutSlugUji, templatDanAhliUji, tetapkanTamatDemoUji } from "./carianLaluan";
export {
  auditHad,
  barisHad,
  idTemplatHad,
  mulaHad,
  rahsiaHadUjian,
  rahsiaPanjangMinUjian,
  sediaHadUjian,
  tambahTenanHad,
} from "./hadUjian";
export {
  anggotaIkutNama,
  bahagianKosong,
  ciptaRawakUjian,
  jadualTeras,
  kiraanTeras,
  klonUji,
  ringkasanTeras,
  tetapanKlonUjian,
} from "./klonUjian";
export * from "./penjana";
export type { PilihanSapuanApl } from "./sapuanUjian";
export { ujiSapuanAplikasi } from "./sapuanUjian";
export type { TemplatDisemai } from "./templat";
export { semaiTemplatTeras } from "./templat";
