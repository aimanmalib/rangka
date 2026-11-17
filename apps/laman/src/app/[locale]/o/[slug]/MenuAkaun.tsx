"use client";

// MenuAkaun.tsx — account menu in the top bar: user, e-mail, role, sign out.
// <details>-based so it works without script; script only adds close on Escape / outside click.

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "@/i18n/navigation";
import Ikon from "./Ikon";
import s from "./menu.module.css";

interface Props {
  nama: string;
  emel: string;
  /** null when the user is signed in but not a member of this organisation */
  peranan: string | null;
}

export default function MenuAkaun({ nama, emel, peranan }: Props) {
  const t = useTranslations("akaun");
  const tPeranan = useTranslations("peranan");
  const router = useRouter();
  const butirRef = useRef<HTMLDetailsElement>(null);
  const [sedang, setSedang] = useState(false);
  const [ralat, setRalat] = useState(false);

  useEffect(() => {
    function tutupLuar(e: PointerEvent) {
      const butir = butirRef.current;
      if (butir?.open && e.target instanceof Node && !butir.contains(e.target)) butir.open = false;
    }
    function tutupEscape(e: KeyboardEvent) {
      const butir = butirRef.current;
      if (e.key !== "Escape" || !butir?.open) return;
      butir.open = false;
      butir.querySelector("summary")?.focus();
    }
    document.addEventListener("pointerdown", tutupLuar);
    document.addEventListener("keydown", tutupEscape);
    return () => {
      document.removeEventListener("pointerdown", tutupLuar);
      document.removeEventListener("keydown", tutupEscape);
    };
  }, []);

  async function keluar() {
    setSedang(true);
    setRalat(false);
    try {
      const jawapan = await fetch("/api/auth/sign-out", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({}),
      });
      if (!jawapan.ok) {
        setRalat(true);
        return;
      }
      router.replace("/");
      router.refresh();
    } catch {
      setRalat(true);
    } finally {
      setSedang(false);
    }
  }

  return (
    <details ref={butirRef} className={s.menu}>
      <summary className={s.butang} aria-label={t("menu")} data-ujian="menu-buka">
        <Ikon nama="orang" />
      </summary>
      <div className={s.panel}>
        <p className={s.nama}>{nama}</p>
        <p className={s.emel}>{emel}</p>
        {peranan !== null && <p className={s.peranan}>{tPeranan(peranan)}</p>}
        <button type="button" className={s.keluar} onClick={keluar} disabled={sedang} aria-busy={sedang}>
          <Ikon nama="keluar" />
          <span>{sedang ? t("keluarSedang") : t("keluar")}</span>
        </button>
        {ralat && (
          <p role="alert" className={s.ralat}>
            {t("ralatKeluar")}
          </p>
        )}
      </div>
    </details>
  );
}
