"use client";

// Result notices of the list screens. A row that was acted on leaves the list after the refresh, so its result is
// announced here, in one live region that stays mounted above the list. The list itself is passed as `children`
// and stays server-rendered.

import { createContext, type ReactNode, useContext, useState } from "react";
import s from "./notis.module.css";

export interface Notis {
  jenis: "ok" | "ralat";
  teks: string;
}

const Konteks = createContext<(notis: Notis | null) => void>(() => {});

/** Post (or clear, with `null`) the notice of the nearest `PenyediaNotis`. */
export function useNotis(): (notis: Notis | null) => void {
  return useContext(Konteks);
}

export default function PenyediaNotis({ children }: { children: ReactNode }) {
  const [notis, setNotis] = useState<Notis | null>(null);

  return (
    <Konteks.Provider value={setNotis}>
      <div role="status" aria-live="polite" className={s.siaran}>
        {notis !== null && <p className={notis.jenis === "ok" ? s.berjaya : s.ralat}>{notis.teks}</p>}
      </div>
      {children}
    </Konteks.Provider>
  );
}
