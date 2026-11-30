import { isLokaliti, lokaliti } from "@rangka/teras";
import { organisasiPengguna } from "@rangka/teras/pelayan";
import { GarisUkur } from "@rangka/ui/kerangka";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import TogolBahasaLaman from "@/kerangka/TogolBahasaLaman";
import { demoUntukLaman, urlDemoLaman } from "@/lib/konfigLaman";
import { dapatDb, sesiSemasa } from "@/lib/pelayan";
import ApaDapat from "./_laman/ApaDapat";
import CaraMula from "./_laman/CaraMula";
import CubaDemo from "./_laman/CubaDemo";
import Rajah from "./_laman/Rajah";
import s from "./laman.module.css";

interface Props {
  params: Promise<{ locale: string }>;
}

export function generateStaticParams() {
  return lokaliti.map((locale) => ({ locale }));
}

export default async function LamanUtama({ params }: Props) {
  const { locale } = await params;

  if (!isLokaliti(locale)) {
    notFound();
  }

  // Dayakan penjanaan statik per-laluan / Enable static generation per route
  setRequestLocale(locale);

  const t = await getTranslations();

  const demoSedia = demoUntukLaman().filter((d) => d.sedia);
  const pengguna = await sesiSemasa();
  const organisasi = pengguna === null ? [] : await organisasiPengguna(await dapatDb(), pengguna.id);

  return (
    <div>
      <header className={s.bar}>
        <span className={s.nama}>{t("rangka.nama")}</span>
        <div className={s.kanan}>
          <TogolBahasaLaman />
          {pengguna === null && (
            <Link href="/masuk" className={s.masukBar}>
              {t("laman.masuk")}
            </Link>
          )}
        </div>
      </header>
      <main className={s.lajur}>
        {organisasi.length > 0 && (
          <section className={s.organisasi} aria-labelledby="tajuk-organisasi">
            <h2 id="tajuk-organisasi" className={s.tajukPanel}>
              {t("laman.organisasiAnda")}
            </h2>
            <ul className={s.senaraiOrg}>
              {organisasi.map((o) => (
                <li key={o.slug}>
                  <Link href={`/o/${o.slug}`} className={s.pautanOrg}>
                    <span className={s.namaOrg}>{o.nama}</span>
                    <span className={s.peranOrg}>{t(`peranan.${o.peranan}`)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
        <section className={s.hero} aria-labelledby="tajuk-laman">
          <GarisUkur label={t("laman.garis")} />
          <h1 id="tajuk-laman" className={s.tajuk}>
            {t("laman.tajuk")}
          </h1>
          <p className={s.pengenalan}>{t("laman.pengenalan")}</p>
          <div className={s.pautanHero}>
            {demoSedia.map((d, i) => (
              <a
                key={d.kunci}
                href={urlDemoLaman(d, locale)}
                className={i === 0 ? s.butangUtama : s.butangKedua}
                data-cta={d.kunci}
              >
                {t(`laman.cuba.${d.kunci}`)}
              </a>
            ))}
            <Link href="/komponen" className={s.pautanSenyap}>
              {t("komponen.pautan")}
            </Link>
          </div>
        </section>
        <Rajah />
        <ApaDapat />
        <CaraMula />
        <CubaDemo locale={locale} />
      </main>
    </div>
  );
}
