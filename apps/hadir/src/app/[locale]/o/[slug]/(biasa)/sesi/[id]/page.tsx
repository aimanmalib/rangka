import a from "@rangka/aplikasi/kulit.module.css";
import { GarisUkur } from "@rangka/ui/kerangka";
import { getTranslations } from "next-intl/server";
import { tutupSesiTindakan } from "@/app/[locale]/o/[slug]/(penuh)/sesi/[id]/paparan/tindakan";
import { bentukOrang, hariNota } from "@/domain/kehadiran";
import { formatMula, kunciKeadaan, kunciTeksKeadaan, labelJenis } from "@/domain/senarai";
import { Link } from "@/i18n/navigation";
import SenaraiKehadiran from "@/komponen/SenaraiKehadiran";
import s from "@/komponen/senaraiKehadiran.module.css";
import TutupHalaman from "@/komponen/TutupHalaman";
import { muatHalamanSesi, type Props } from "@/lib/halamanSesi";
import { dapatDb } from "@/lib/pelayan";
import { senaraiKehadiran } from "@/servis/kehadiran";
import { bacaTetapanHadir } from "@/servis/tetapan";
import { batalManualTindakan, tandaManualTindakan } from "./tindakan";

/**
 * Attendance page of one sesi (R5, R7, R10): who was expected and who is marked, the extras apart, the manual mark and its
 * undo, and the close control. Staf (own sesi) and pentadbir only: a pengguna gets the refusal panel and nothing of the
 * sesi. An unknown sesi or another organisation's sesi shows the same "not available" panel as the projector page.
 */
export default async function KehadiranSesi(props: Props) {
  const halaman = await muatHalamanSesi(props, "hadir.kehadiran", senaraiKehadiran);
  if ("papar" in halaman) return halaman.papar;
  const { konteks, locale, slug, hasil } = halaman;
  const { organisasi } = konteks;

  const t = await getTranslations("hadir.kehadiran");
  const tMesej = await getTranslations();
  const db = await dapatDb();

  const { sesi, kiraan } = hasil;
  const tetapan = await bacaTetapanHadir(db, organisasi.id);
  const zon = konteks.tetapan.zonMasa;
  const keadaan = kunciKeadaan(sesi.keadaan);
  const dijangka = hasil.dijangka.map((r) => bentukOrang(r, locale, zon));
  const tambahan = hasil.tambahan.map((r) => bentukOrang(r, locale, zon));
  const tunjukPaparan = hasil.bolehPaparKod && keadaan !== "ditutup";

  return (
    <main className={a.lajur}>
      <title>{`${sesi.tajuk} · ${t("tajuk")}`}</title>
      <GarisUkur label={t("garis")} />
      <h1 className={a.tajuk}>{sesi.tajuk}</h1>
      <p className={s.ringkas}>
        {labelJenis(tetapan.jenisSesi, sesi.jenis, locale)} · {formatMula(sesi.mula, locale, zon)}
      </p>
      <p className={s.ringkas}>
        <span className={`${s.keadaan} ${s[keadaan]}`} data-lajur="keadaan">
          {tMesej(kunciTeksKeadaan[keadaan])}
        </span>
      </p>
      <p className={s.kiraan} data-lajur="kiraan">
        <span className={s.xy} data-lajur="kiraan-xy">
          <span className={s.labelKiraan}>{t("kiraanLabel")}</span>
          {t("kiraan", { hadir: kiraan.hadir, dijangka: kiraan.dijangka })}
        </span>
        {kiraan.tambahan > 0 && (
          <span className={s.tambahanKiraan} data-lajur="kiraan-tambahan">
            {t("tambahanKiraan", { tambahan: kiraan.tambahan })}
          </span>
        )}
      </p>
      <div className={s.tindakan}>
        {tunjukPaparan && (
          <Link href={`/o/${slug}/sesi/${encodeURIComponent(sesi.id)}/paparan`} className={s.pautanUtama}>
            {t("paparan")}
          </Link>
        )}
        {hasil.bolehTutup && <TutupHalaman slug={slug} sesiId={sesi.id} tutup={tutupSesiTindakan} />}
      </div>
      <SenaraiKehadiran
        slug={slug}
        sesiId={sesi.id}
        dijangka={dijangka}
        tambahan={tambahan}
        bolehTanda={hasil.bolehTanda}
        calon={hasil.calon}
        hariNota={hariNota(keadaan, hasil.bolehTanda, tetapan.hariTandaManual)}
        tanda={tandaManualTindakan}
        batal={batalManualTindakan}
      />
      <p>
        <Link href={`/o/${slug}`} className={s.kembali}>
          {t("kembali")}
        </Link>
      </p>
    </main>
  );
}
