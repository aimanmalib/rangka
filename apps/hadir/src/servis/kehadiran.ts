// Attendance list, manual mark and undo of one sesi, and "my attendance" (R5, R7, R10). The code lives in three files to
// stay small: `kehadiranManual.ts` (writes), `kehadiranSenarai.ts` and `kehadiranSaya.ts` (the reads). Import from here.

export {
  batalManual,
  type HasilBatalManual,
  type HasilTandaManual,
  type ParamManual,
  tandaManual,
} from "./kehadiranManual";
export {
  type BarisSaya,
  type HasilKehadiranSaya,
  type JumlahSaya,
  kehadiranSaya,
  type ParamKehadiranSaya,
} from "./kehadiranSaya";
export {
  type BarisJangkaan,
  type BarisTambahan,
  type Calon,
  type HasilSenaraiKehadiran,
  type ParamSenaraiKehadiran,
  type SenaraiKehadiran,
  senaraiKehadiran,
} from "./kehadiranSenarai";
