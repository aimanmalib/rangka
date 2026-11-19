// Attendance list, manual mark and undo of one sesi (R5, R7, R10). The code lives in two files to stay small:
// `kehadiranManual.ts` (writes) and `kehadiranSenarai.ts` (the read). Import from here.

export {
  batalManual,
  type HasilBatalManual,
  type HasilTandaManual,
  type ParamManual,
  tandaManual,
} from "./kehadiranManual";
export {
  type BarisJangkaan,
  type BarisTambahan,
  type Calon,
  type HasilSenaraiKehadiran,
  type ParamSenaraiKehadiran,
  type SenaraiKehadiran,
  senaraiKehadiran,
} from "./kehadiranSenarai";
