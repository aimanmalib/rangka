import { useLocale, useTranslations } from "next-intl";
import { gambarProduk } from "@/lib/konfigJuri";
import p from "../pentas.module.css";
import TelefonBingkai from "./TelefonBingkai";

// Pentas: jalur papan penuh lebar dengan bingkai pelayar (Tempah, desktop) dan bingkai telefon (Hadir) di atas gambar sebenar.
// Stage: a full-bleed papan band with a browser frame (Tempah, desktop) and a phone frame (Hadir) around real screenshots.
export default function Pentas() {
  const t = useTranslations("laman.wira");
  const locale = useLocale();
  const desktop = gambarProduk("tempah", "desktop", locale);
  const telefon = gambarProduk("hadir", "telefon", locale);

  return (
    <div className={p.pentas}>
      <div className={p.dalam}>
        <div className={p.susunan}>
          <div className={p.pelayar}>
            <div className={p.jalurPelayar}>
              <span className={p.alamat}>{t("alamat")}</span>
            </div>
            {/* biome-ignore lint/performance/noImgElement: static screenshots with fixed size from konfig.json */}
            <img
              className={p.gambarPelayar}
              src={desktop.src}
              width={desktop.lebar}
              height={desktop.tinggi}
              alt={t("altDesktop")}
              loading="eager"
              fetchPriority="high"
              decoding="async"
            />
          </div>
          <div className={p.telefonPentas}>
            <TelefonBingkai
              terapung
              src={telefon.src}
              lebar={telefon.lebar}
              tinggi={telefon.tinggi}
              alt={t("altTelefon")}
              segera
            />
          </div>
        </div>
        <p className={p.kapsyen}>{t("kapsyen")}</p>
      </div>
    </div>
  );
}
