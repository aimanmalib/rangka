"use client";

// packages/aplikasi/src/masuk/BlokSertai.tsx
// Blok "Sertai sesi ini": satu <form method="post"> ke /api/demo/sertai dengan `lokal` dan `ke` tersembunyi dan SATU butang.
// Berfungsi tanpa JavaScript; bahagian klien hanya menanda sibuk supaya tidak ditekan dua kali.
// The "Join this session" block: one <form method="post"> to /api/demo/sertai with hidden `lokal` and `ke` and ONE button.
// Works without JavaScript; the client part only marks the button busy against a double press.
// Text comes from the root messages `demo.sertai.*`. Classes are those of ButangDemo (demo.module.css).

import { useTranslations } from "next-intl";
import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import styles from "./demo.module.css";

export interface PropsBlokSertai {
  lokal: string;
  /** The rebuilt check-in path of the sesi, never a raw query value. */
  ke: string;
}

export default function BlokSertai({ lokal, ke }: PropsBlokSertai) {
  const t = useTranslations("demo.sertai");
  const idTajuk = useId();
  const sedangRef = useRef(false);
  const [sibuk, setSibuk] = useState(false);

  // Back/forward cache restores the page with the busy state still set: clear it.
  useEffect(() => {
    function semulaPaparan(e: PageTransitionEvent) {
      if (!e.persisted) return;
      sedangRef.current = false;
      setSibuk(false);
    }
    window.addEventListener("pageshow", semulaPaparan);
    return () => window.removeEventListener("pageshow", semulaPaparan);
  }, []);

  function hantar(e: FormEvent<HTMLFormElement>) {
    if (sedangRef.current) {
      e.preventDefault();
      return;
    }
    sedangRef.current = true;
    setSibuk(true);
  }

  return (
    <section className={styles.blok} aria-labelledby={idTajuk} data-rangka="demo" data-demo-sertai="">
      <h2 id={idTajuk} className={styles.tajuk}>
        {t("tajuk")}
      </h2>
      <p className={styles.terangan}>{t("terangan")}</p>
      <form method="post" action="/api/demo/sertai" className={styles.borang} onSubmit={hantar}>
        <input type="hidden" name="lokal" value={lokal} />
        <input type="hidden" name="ke" value={ke} />
        <button type="submit" className={styles.butang} disabled={sibuk} aria-busy={sibuk}>
          {sibuk ? t("sedang") : t("butang")}
        </button>
      </form>
    </section>
  );
}
