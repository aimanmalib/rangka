import { useLocale, useTranslations } from "next-intl";
import { gambarProduk, gambarProdukTanpa } from "@/lib/konfigJuri";
import p from "../pentas.module.css";
import GambarXray from "./GambarXray";
import TelefonBingkai from "./TelefonBingkai";

// Pentas: panel papan dengan bingkai pelayar (Tempah, desktop) dan bingkai telefon (Hadir) di atas gambar sebenar.
// Setiap gambar bergerak: skrin tanpa X-ray, lalu bingkai X-ray memudar masuk (CSS, tiga kitaran, berhenti pada X-ray).
// Stage: papan panel with a browser frame (Tempah, desktop) and a phone frame (Hadir) around real screenshots.
// Each picture moves: the screen without X-ray, then the X-ray frame fades in (CSS, three cycles, ends on X-ray).
export default function Pentas() {
  const t = useTranslations("laman.wira");
  const locale = useLocale();
  const desktop = gambarProduk("tempah", "desktop", locale);
  const desktopTanpa = gambarProdukTanpa("tempah", "desktop", locale);
  const telefon = gambarProduk("hadir", "telefon", locale);
  const telefonTanpa = gambarProdukTanpa("hadir", "telefon", locale);

  return (
    <div className={p.pentas}>
      <div className={p.dalam}>
        <div className={p.susunan}>
          <div className={p.pelayar}>
            <div className={p.jalurPelayar}>
              <span className={p.alamat}>{t("alamat")}</span>
            </div>
            <GambarXray
              kelas={p.gambarPelayar ?? ""}
              src={desktop.src}
              srcTanpa={desktopTanpa.src}
              lebar={desktop.lebar}
              tinggi={desktop.tinggi}
              alt={t("altDesktop")}
            />
          </div>
          <div className={p.telefonPentas}>
            <TelefonBingkai
              terapung
              src={telefon.src}
              srcTanpa={telefonTanpa.src}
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
