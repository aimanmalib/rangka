// Server-safe: the shared skeleton bar with the language toggle and, once signed in, the account menu.

import { MenuAkaunApp } from "@rangka/aplikasi/akaun";
import type { Peranan } from "@rangka/teras";
import { BarRangka } from "@rangka/ui/kerangka";
import type { ReactNode } from "react";
import TogolBahasaApp from "./TogolBahasaApp";

interface Props {
  /** Empty while no organisation data may be shown (sign-in, refusal). */
  namaOrg?: string;
  logo?: string;
  pengguna?: { nama: string; emel: string };
  /** null = signed in but not a member of the organisation */
  peranan?: Peranan | null;
}

export default function BarRangkaTempah({ namaOrg = "", logo = "", pengguna, peranan = null }: Props): ReactNode {
  return (
    <BarRangka namaOrg={namaOrg} logo={logo}>
      <TogolBahasaApp />
      {pengguna && <MenuAkaunApp nama={pengguna.nama} emel={pengguna.emel} peranan={peranan} />}
    </BarRangka>
  );
}
