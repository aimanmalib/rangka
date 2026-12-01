"use client";

// packages/aplikasi/src/masuk/BorangMasuk.tsx
// Borang log masuk sebelah pelanggan, dikongsi semua aplikasi. Hantar ke /api/auth/sign-in/email lalu ubah hala.
// Semua teks daripada mesej next-intl (masuk.*, dalam mesej teras). Tiada import daripada aplikasi.
// Client-side sign-in form shared by every app. Posts to /api/auth/sign-in/email and redirects on success.
// All text comes from next-intl messages (masuk.*, in the core messages). Nothing is imported from an app.

import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { type FormEvent, useRef, useState } from "react";
import BlokSertai from "./BlokSertai";
import ButangDemo from "./ButangDemo";
import { keadaanDemo } from "./keadaanDemo";
import styles from "./masuk.module.css";
import { sasaranSelamat } from "./sasaran";
import { semakMasuk } from "./semakMasuk";

interface Props {
  locale: string;
  /** Demo buttons (label = full message key) and the lifetime in hours and the rate-limit window in minutes. Absent: no demo block. */
  demo?: { butang: readonly { kunci: string; label: string }[]; umurJam: number; tetingkapMinit: number };
  /** The rebuilt check-in path of a live demo sesi (`cariSertai().laluan`). Present: the join block shows first. Needs `demo`. */
  sertai?: { ke: string };
}

interface RalatMedan {
  emel?: string;
  kataLaluan?: string;
}

export default function BorangMasuk({ locale, demo, sertai }: Props) {
  const t = useTranslations("masuk");
  const router = useRouter();
  const searchParams = useSearchParams();

  const [emelNilai, setEmelNilai] = useState("");
  const [kataLaluanNilai, setKataLaluanNilai] = useState("");
  const [sedang, setSedang] = useState(false);
  const [ralat, setRalat] = useState<string | null>(null);
  const [ralatMedan, setRalatMedan] = useState<RalatMedan>({});
  const emelRef = useRef<HTMLInputElement>(null);
  const kataLaluanRef = useRef<HTMLInputElement>(null);

  function teksRalatMedan(kunci: keyof RalatMedan): string | undefined {
    const nilai = ralatMedan[kunci];
    if (!nilai) return undefined;
    return t(nilai);
  }

  async function hantar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setRalat(null);

    // Semak medan. / Validate fields.
    const ralat = semakMasuk(emelNilai, kataLaluanNilai);
    setRalatMedan(ralat);

    if (Object.keys(ralat).length > 0) {
      // Fokus medan tidak sah yang pertama. / Focus the first invalid field.
      if (ralat.emel && emelRef.current) {
        emelRef.current.focus();
      } else if (ralat.kataLaluan && kataLaluanRef.current) {
        kataLaluanRef.current.focus();
      }
      return;
    }

    setSedang(true);

    try {
      const response = await fetch("/api/auth/sign-in/email", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: emelNilai, password: kataLaluanNilai }),
      });

      if (response.status === 401 || response.status === 400) {
        setRalat(t("ralat"));
        return;
      }

      if (!response.ok) {
        setRalat(t("ralatUmum"));
        return;
      }

      // Ubah hala: ikut ?ke= jika ia laluan dalam tapak. / Redirect: honour ?ke= when it is a same-site path.
      const ke = searchParams.get("ke");
      const sasaran = sasaranSelamat(ke, locale);
      router.push(sasaran);
    } catch {
      setRalat(t("ralatUmum"));
    } finally {
      setSedang(false);
    }
  }

  const borang = (
    <form onSubmit={hantar} className={styles.borang} noValidate data-rangka="masuk">
      <div className={styles.medan}>
        <label htmlFor="emel" className={styles.label}>
          {t("emel")}
        </label>
        <input
          id="emel"
          ref={emelRef}
          type="email"
          autoComplete="email"
          required
          disabled={sedang}
          value={emelNilai}
          onChange={(e) => {
            setEmelNilai(e.target.value);
            if (ralatMedan.emel) {
              setRalatMedan({ ...ralatMedan, emel: undefined });
            }
          }}
          className={styles.input}
          aria-invalid={!!ralatMedan.emel}
          aria-describedby={ralatMedan.emel ? "masuk-ralat-emel" : undefined}
        />
        {ralatMedan.emel && (
          <p id="masuk-ralat-emel" className={styles.ralatMedan}>
            {teksRalatMedan("emel")}
          </p>
        )}
      </div>

      <div className={styles.medan}>
        <label htmlFor="kata-laluan" className={styles.label}>
          {t("kataLaluan")}
        </label>
        <input
          id="kata-laluan"
          ref={kataLaluanRef}
          type="password"
          autoComplete="current-password"
          required
          disabled={sedang}
          value={kataLaluanNilai}
          onChange={(e) => {
            setKataLaluanNilai(e.target.value);
            if (ralatMedan.kataLaluan) {
              setRalatMedan({ ...ralatMedan, kataLaluan: undefined });
            }
          }}
          className={styles.input}
          aria-invalid={!!ralatMedan.kataLaluan}
          aria-describedby={ralatMedan.kataLaluan ? "masuk-ralat-kata-laluan" : undefined}
        />
        {ralatMedan.kataLaluan && (
          <p id="masuk-ralat-kata-laluan" className={styles.ralatMedan}>
            {teksRalatMedan("kataLaluan")}
          </p>
        )}
      </div>

      {ralat && (
        <p id="masuk-ralat" role="alert" className={styles.ralat}>
          {ralat}
        </p>
      )}

      <button type="submit" disabled={sedang} className={styles.butang} aria-busy={sedang}>
        {sedang ? t("sedang") : t("hantar")}
      </button>
    </form>
  );

  // No demo prop (laman): the form alone, as before. / Without the demo prop the form renders alone.
  if (!demo) return borang;

  // The demo block is a sibling of the password form, never inside it (no nested forms).
  const keadaan = keadaanDemo(searchParams);
  const blok = (
    <ButangDemo
      lokal={locale}
      butang={demo.butang}
      umurJam={demo.umurJam}
      tetingkapMinit={demo.tetingkapMinit}
      ralat={keadaan.ralat}
      minit={keadaan.minit}
      diAtas={keadaan.diAtas}
    />
  );
  return (
    <div className={styles.pembungkus}>
      {sertai ? <BlokSertai lokal={locale} ke={sertai.ke} /> : null}
      {keadaan.diAtas ? blok : null}
      {borang}
      {keadaan.diAtas ? null : blok}
    </div>
  );
}
