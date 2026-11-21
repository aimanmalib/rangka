"use client";

// MenuAkaun.tsx — account menu in the top bar: user, e-mail, role, sign out.
// <details>-based so it works without script; script only adds close on Escape / outside click.
// Text arrives as props; the app supplies the sign-out action.

import { useEffect, useRef, useState } from "react";
import Ikon from "./Ikon";
import s from "./menu.module.css";

export interface TeksMenuAkaun {
  menu: string;
  keluar: string;
  keluarSedang: string;
  ralatKeluar: string;
}

interface Props {
  nama: string;
  emel: string;
  /** Already translated role label; omit when the user has no role here */
  labelPeranan?: string;
  teks: TeksMenuAkaun;
  /** Resolve true when signed out; false (or a throw) shows the error line */
  onKeluar: () => Promise<boolean>;
}

export default function MenuAkaun({ nama, emel, labelPeranan, teks, onKeluar }: Props) {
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
      if (!(await onKeluar())) setRalat(true);
    } catch {
      setRalat(true);
    } finally {
      setSedang(false);
    }
  }

  return (
    <details ref={butirRef} className={s.menu} data-rangka="akaun">
      <summary className={s.butang} aria-label={teks.menu} data-ujian="menu-buka">
        <Ikon nama="orang" />
      </summary>
      <div className={s.panel}>
        <p className={s.nama}>{nama}</p>
        <p className={s.emel}>{emel}</p>
        {labelPeranan !== undefined && <p className={s.peranan}>{labelPeranan}</p>}
        <button type="button" className={s.keluar} onClick={keluar} disabled={sedang} aria-busy={sedang}>
          <Ikon nama="keluar" />
          <span>{sedang ? teks.keluarSedang : teks.keluar}</span>
        </button>
        {ralat && (
          <p role="alert" className={s.ralat}>
            {teks.ralatKeluar}
          </p>
        )}
      </div>
    </details>
  );
}
