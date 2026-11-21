// BarRangka.tsx — sticky top bar: logo + organisation name (left), caller-supplied slot (right).

import type { ReactNode } from "react";
import s from "./bar.module.css";

interface Props {
  namaOrg: string;
  logo: string;
  /** Right-hand side: language toggle, account menu, ... */
  children?: ReactNode;
}

export default function BarRangka({ namaOrg, logo, children }: Props) {
  return (
    <header className={s.bar} data-bar-rangka="" data-rangka="bar">
      <div className={s.sisiKiri}>
        {/* plain <img>: the logo URL is owner-set (any https host) and this package does not depend on next/image */}
        {logo && <img src={logo} alt="" width={32} height={32} className={s.logoOrg} />}
        {namaOrg && <span className={s.namaOrg}>{namaOrg}</span>}
      </div>
      <div className={s.sisiKanan}>{children}</div>
    </header>
  );
}
