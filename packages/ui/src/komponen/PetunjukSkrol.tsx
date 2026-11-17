"use client";

// PetunjukSkrol — scroll hint that appears only when a table overflows.
// Starts hidden (server markup), then shows if the table's scrollWidth exceeds its clientWidth.

import { useEffect, useState } from "react";
import s from "./jadual.module.css";
import { perluPetunjuk } from "./petunjukSkrol";

interface Props {
  teks: string;
  idKawasan: string;
}

export default function PetunjukSkrol({ teks, idKawasan }: Props) {
  const [limpah, setLimpah] = useState(false);

  useEffect(() => {
    const kawasan = document.getElementById(idKawasan);
    if (!kawasan) return;

    const kemas = () => {
      setLimpah(perluPetunjuk(kawasan.scrollWidth, kawasan.clientWidth));
    };

    kemas();

    // Keep hint updated when window resizes.
    if (typeof ResizeObserver === "undefined") return;

    const pemerhati = new ResizeObserver(kemas);
    pemerhati.observe(kawasan);

    return () => pemerhati.disconnect();
  }, [idKawasan]);

  return (
    <p className={s.petunjuk} hidden={!limpah}>
      {teks}
    </p>
  );
}
