import { halamanRumah } from "@rangka/aplikasi/kulit/rumah";
import s from "@rangka/aplikasi/kulit.module.css";
import { laluanMasukDemo } from "@rangka/aplikasi/masuk";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import TogolBahasaApp from "@/kerangka/TogolBahasaApp";
import { tetapanDemoAplikasi } from "@/lib/pelayan";

export default function LamanUtama({ params }: { params: Promise<{ locale: string }> }) {
  return halamanRumah(params, {
    lokaliti: routing.locales,
    tetapanDemo: tetapanDemoAplikasi,
    togolBahasa: <TogolBahasaApp />,
    kunci: {
      nama: "aplikasi.nama",
      garis: "aplikasi.garis",
      tajuk: "aplikasi.tajuk",
      pengenalan: "aplikasi.pengenalan",
      masuk: "masuk.tajuk",
    },
    pautanMasuk: (teks) => (
      <Link href={laluanMasukDemo} className={s.pautan}>
        {teks}
      </Link>
    ),
  });
}
