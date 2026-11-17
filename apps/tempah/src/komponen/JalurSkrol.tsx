"use client";

import { type ReactNode, useEffect, useRef } from "react";

interface Props {
  label: string;
  className: string | undefined;
  /** Selected date. The effect re-runs when it changes, because client navigation keeps this component mounted. */
  tarikh: string;
  children: ReactNode;
}

/**
 * The scrolling element of the date strip. After mount it sets `scrollLeft` of the strip (never `scrollIntoView`,
 * which would scroll the page) so the `aria-current="date"` item is fully visible. The links stay in the server markup.
 */
export default function JalurSkrol({ label, className, tarikh, children }: Props) {
  const rujukan = useRef<HTMLElement>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `tarikh` is a trigger, the effect reads the DOM (`aria-current`).
  useEffect(() => {
    const jalur = rujukan.current;
    const semasa = jalur?.querySelector<HTMLElement>('[aria-current="date"]');
    if (!jalur || !semasa) return;
    const gaya = getComputedStyle(jalur);
    const ruangKiri = Number.parseFloat(gaya.paddingLeft) || 0;
    const ruangKanan = Number.parseFloat(gaya.paddingRight) || 0;
    const kotakJalur = jalur.getBoundingClientRect();
    const kotak = semasa.getBoundingClientRect();
    const kiri = kotak.left - kotakJalur.left + jalur.scrollLeft;
    const kanan = kiri + kotak.width;
    if (kiri - ruangKiri < jalur.scrollLeft) {
      jalur.scrollLeft = Math.max(0, kiri - ruangKiri);
    } else if (kanan + ruangKanan > jalur.scrollLeft + jalur.clientWidth) {
      jalur.scrollLeft = kanan + ruangKanan - jalur.clientWidth;
    }
  }, [tarikh]);

  return (
    <nav ref={rujukan} aria-label={label} className={className}>
      {children}
    </nav>
  );
}
