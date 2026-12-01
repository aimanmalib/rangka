import { isLokaliti, lokaliti } from "@rangka/teras";
import { organisasiPengguna } from "@rangka/teras/pelayan";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { dapatDb, sesiSemasa } from "@/lib/pelayan";
import BinaKiro from "./_laman/BinaKiro";
import CaraMula from "./_laman/CaraMula";
import DuaAplikasi from "./_laman/DuaAplikasi";
import Had from "./_laman/Had";
import Hero from "./_laman/Hero";
import Kaki from "./_laman/Kaki";
import Kepala from "./_laman/Kepala";
import Masalah from "./_laman/Masalah";
import Organisasi from "./_laman/Organisasi";
import Pentas from "./_laman/Pentas";
import Rajah from "./_laman/Rajah";
import UntukJuri from "./_laman/UntukJuri";
import Xray from "./_laman/Xray";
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

  const pengguna = await sesiSemasa();
  const organisasi = pengguna === null ? [] : await organisasiPengguna(await dapatDb(), pengguna.id);

  return (
    <div>
      <Kepala tawarkanMasuk={pengguna === null} />
      <main className={s.utama}>
        <div className={s.dalam}>
          {organisasi.length > 0 && <Organisasi organisasi={organisasi} />}
          <Hero />
        </div>
        <Pentas />
        <Masalah />
        <DuaAplikasi />
        <Xray />
        <div className={s.dalamBahagian}>
          <Rajah />
          <CaraMula />
        </div>
        <BinaKiro />
        <UntukJuri />
        <Had />
      </main>
      <Kaki />
    </div>
  );
}
