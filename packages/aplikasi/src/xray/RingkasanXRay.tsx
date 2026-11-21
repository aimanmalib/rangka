// RingkasanXRay.tsx: ringkasan X-ray. Telefon (< 1024 px): satu baris padat di bawah bar atas. ≥ 768 px: ditambah ayat penuh dan
// nota. ≥ 1024 px: panel kecil di bawah kiri (dalam lebar lajur kiri). Kawasan status (role="status"); pembaca skrin
// mendengar ayat penuh dan nota sekali, salinan visual ditandakan aria-hidden. Tiada hook; teks sudah diterjemah.
// X-ray summary. Phone (< 1024 px): one compact line under the top bar. ≥ 768 px: plus the full sentence and note.
// ≥ 1024 px: a small bottom-left panel (inside the rail width). A status region; screen readers hear the full sentence
// and the note once, the visual copies are aria-hidden. No hooks; the texts are already translated.

import s from "./xray.module.css";

interface Angka {
  /** Angka diformat, cth "53 %". / Formatted figure. */
  nilai: string;
  /** Nama, huruf kecil. / Lowercase name. */
  nama: string;
}

interface Props {
  /** Satu baris padat, cth "rangka 53 % · tempah 47 %". / The compact line. */
  ringkas: string;
  /** Ayat penuh. / The full sentence. */
  teks: string;
  /** Baris kecil: label menamakan sesi Kiro yang membina setiap bahagian. / Short line about the Kiro sessions. */
  nota: string;
  /** Jumlah baris kod, cth "12 936 baris kod". / Total lines, formatted. */
  baris: string;
  rangka: Angka;
  aplikasi: Angka;
  /** 0 hingga 100: bahagian rangka pada jalur ukur. / Skeleton share on the measuring bar. */
  peratusRangka: number;
}

export default function RingkasanXRay({ ringkas, teks, nota, baris, rangka, aplikasi, peratusRangka }: Props) {
  return (
    <div className={s.ringkasan} role="status" data-xray-ringkasan="">
      <p className={s.ringkas} aria-hidden="true">
        {ringkas}
      </p>
      <p className={s.angka} aria-hidden="true">
        <span className={s.sel}>
          <span className={s.besar}>{rangka.nilai}</span>
          <span className={s.nama}>{rangka.nama}</span>
        </span>
        <span className={s.sel}>
          <span className={s.besar}>{aplikasi.nilai}</span>
          <span className={s.nama}>{aplikasi.nama}</span>
        </span>
      </p>
      <span className={s.jalur} aria-hidden="true">
        <span className={s.isi} style={{ width: `${peratusRangka}%` }} />
      </span>
      <p className={s.baris} aria-hidden="true">
        {baris}
      </p>
      <p className={s.teks}>{teks}</p>
      <p className={s.nota}>{nota}</p>
    </div>
  );
}
