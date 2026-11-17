// Server-safe: composes the shared bar with the app's client adapters.

import { MenuAkaunApp } from "@rangka/aplikasi/akaun";
import type { Peranan } from "@rangka/teras";
import { BarRangka } from "@rangka/ui/kerangka";
import TogolBahasaLaman from "./TogolBahasaLaman";

interface Props {
  namaOrg: string;
  logo: string;
  pengguna?: { nama: string; emel: string };
  /** null = signed in but not a member of the organisation */
  peranan?: Peranan | null;
}

export default function BarRangkaLaman({ namaOrg, logo, pengguna, peranan }: Props) {
  return (
    <BarRangka namaOrg={namaOrg} logo={logo}>
      <TogolBahasaLaman />
      {pengguna && <MenuAkaunApp nama={pengguna.nama} emel={pengguna.emel} peranan={peranan ?? null} />}
    </BarRangka>
  );
}
