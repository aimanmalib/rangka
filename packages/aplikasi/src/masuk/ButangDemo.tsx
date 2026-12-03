"use client";

// packages/aplikasi/src/masuk/ButangDemo.tsx
// Blok "Cuba tanpa akaun": satu <form method="post"> bagi setiap butang, hantar ke /api/demo/mula. Berfungsi tanpa JavaScript.
// Bahagian klien kecil: semasa permulaan berjalan, butang ditanda sibuk dan semua butang demo dimatikan.
// The "Try it without an account" block: one <form method="post"> per button, posting to /api/demo/mula. Works without
// JavaScript. The small client part marks the pressed button busy and disables every demo button while a start runs.
// Every text comes from the root messages (demo.*, ralat.demo.*), a button label is a full message key.

import { useTranslations } from "next-intl";
import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import type { KodRalatDemo } from "../demo/mulaHttp";
import styles from "./demo.module.css";

export interface PropsButangDemo {
  lokal: string;
  butang: readonly { kunci: string; label: string }[];
  umurJam: number;
  /** Rate-limit window in minutes from the settings; shown when the URL carries no wait. */
  tetingkapMinit: number;
  ralat: KodRalatDemo | null;
  minit: number | null;
  /** True when the block sits above the password form: the "or" line then goes below the block, else above it. */
  diAtas?: boolean;
  /** False hides the "or" line (a page with no password form to separate from). Default true. */
  pemisah?: boolean;
}

export default function ButangDemo({
  lokal,
  butang,
  umurJam,
  tetingkapMinit,
  ralat,
  minit,
  diAtas = true,
  pemisah: denganPemisah = true,
}: PropsButangDemo) {
  const t = useTranslations();
  const idTajuk = useId();
  const sedangRef = useRef(false);
  const [sibuk, setSibuk] = useState<string | null>(null);

  // Back/forward cache restores the page with the busy state still set: clear it. / Bfcache restore clears the busy state.
  useEffect(() => {
    function semulaPaparan(e: PageTransitionEvent) {
      if (!e.persisted) return;
      sedangRef.current = false;
      setSibuk(null);
    }
    window.addEventListener("pageshow", semulaPaparan);
    return () => window.removeEventListener("pageshow", semulaPaparan);
  }, []);

  function hantar(e: FormEvent<HTMLFormElement>, kunci: string) {
    if (sedangRef.current) {
      e.preventDefault();
      return;
    }
    sedangRef.current = true;
    setSibuk(kunci);
  }

  const pemisah = denganPemisah ? (
    <p className={styles.pemisah} aria-hidden="true">
      {t("demo.atau")}
    </p>
  ) : null;

  return (
    <>
      {diAtas ? null : pemisah}
      <section className={styles.blok} aria-labelledby={idTajuk} data-rangka="demo">
        <h2 id={idTajuk} className={styles.tajuk}>
          {t("demo.tajuk")}
        </h2>
        <p className={styles.terangan}>{t("demo.terangan", { jam: umurJam })}</p>
        {ralat && (
          <p role="alert" className={styles.ralat}>
            {t(`ralat.demo.${ralat}`, { minit: minit ?? tetingkapMinit })}
          </p>
        )}
        <div className={styles.senarai}>
          {butang.map((b) => {
            // Optional helper line: the message `<label>Bantuan`, read only when it exists (no layout change otherwise).
            const kunciBantuan = `${b.label}Bantuan`;
            const adaBantuan = t.has(kunciBantuan);
            const idBantuan = `${idTajuk}-${b.kunci}`;
            return (
              <form
                key={b.kunci}
                method="post"
                action="/api/demo/mula"
                className={styles.borang}
                onSubmit={(e) => hantar(e, b.kunci)}
              >
                <input type="hidden" name="lokal" value={lokal} />
                <input type="hidden" name="butang" value={b.kunci} />
                <button
                  type="submit"
                  className={styles.butang}
                  disabled={sibuk !== null}
                  aria-busy={sibuk === b.kunci}
                  aria-describedby={adaBantuan ? idBantuan : undefined}
                >
                  {sibuk === b.kunci ? t("demo.sedang") : t(b.label)}
                </button>
                {adaBantuan && (
                  <p id={idBantuan} className={styles.bantuan}>
                    {t(kunciBantuan)}
                  </p>
                )}
              </form>
            );
          })}
        </div>
      </section>
      {diAtas ? pemisah : null}
    </>
  );
}
