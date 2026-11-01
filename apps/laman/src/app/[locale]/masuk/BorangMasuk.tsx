"use client";

// apps/laman/src/app/[locale]/masuk/BorangMasuk.tsx
// Client-side sign-in form.
// Posts credentials to /api/auth/sign-in/email and redirects on success.
// All display text comes from next-intl messages (masuk.*).

import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { type FormEvent, useState } from "react";
import { useRouter } from "@/i18n/navigation";
import styles from "./masuk.module.css";

interface Props {
  locale: string;
}

export default function BorangMasuk({ locale }: Props) {
  const t = useTranslations("masuk");
  const router = useRouter();
  const searchParams = useSearchParams();

  const [emelNilai, setEmelNilai] = useState("");
  const [kataLaluanNilai, setKataLaluanNilai] = useState("");
  const [sedang, setSedang] = useState(false);
  const [ralat, setRalat] = useState<string | null>(null);

  async function hantar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSedang(true);
    setRalat(null);

    try {
      const response = await fetch("/api/auth/sign-in/email", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: emelNilai, password: kataLaluanNilai }),
      });

      if (!response.ok) {
        setRalat(t("ralat"));
        return;
      }

      // Redirect: honour ?ke= query param if it starts with "/"
      const ke = searchParams.get("ke");
      const sasaran = ke?.startsWith("/") ? ke : `/${locale}`;
      router.push(sasaran);
    } catch {
      setRalat(t("ralat"));
    } finally {
      setSedang(false);
    }
  }

  return (
    <form onSubmit={hantar} className={styles.borang} noValidate>
      <div className={styles.medan}>
        <label htmlFor="emel" className={styles.label}>
          {t("emel")}
        </label>
        <input
          id="emel"
          type="email"
          autoComplete="email"
          required
          disabled={sedang}
          value={emelNilai}
          onChange={(e) => setEmelNilai(e.target.value)}
          className={styles.input}
          aria-describedby={ralat ? "masuk-ralat" : undefined}
        />
      </div>

      <div className={styles.medan}>
        <label htmlFor="kata-laluan" className={styles.label}>
          {t("kataLaluan")}
        </label>
        <input
          id="kata-laluan"
          type="password"
          autoComplete="current-password"
          required
          disabled={sedang}
          value={kataLaluanNilai}
          onChange={(e) => setKataLaluanNilai(e.target.value)}
          className={styles.input}
          aria-describedby={ralat ? "masuk-ralat" : undefined}
        />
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
}
