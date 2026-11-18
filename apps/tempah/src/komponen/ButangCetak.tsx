"use client";

import { Butang } from "@rangka/ui/komponen";

/** Opens the browser print dialog (R14). The label comes from the page, so this file holds no text. */
export default function ButangCetak({ label }: { label: string }) {
  return (
    <Butang jenis="utama" onClick={() => window.print()}>
      {label}
    </Butang>
  );
}
