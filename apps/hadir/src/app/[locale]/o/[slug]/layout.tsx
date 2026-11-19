// Guard, refusal panel and shell are shared: see LayoutOrganisasiApp in @rangka/aplikasi. Only the nav is Hadir's own.

import { LayoutOrganisasiApp } from "@rangka/aplikasi/kulit/layout";
import type { ReactNode } from "react";
import { kebenaran } from "@/domain/izin";
import { navigasiUntuk } from "@/domain/navigasi";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import NavRangkaHadir from "@/kerangka/NavRangkaHadir";
import TogolBahasaApp from "@/kerangka/TogolBahasaApp";
import { tetapanNavigasi } from "@/konfig";
import { muatKonteksOrg } from "@/lib/pelayan";

interface Props {
  children: ReactNode;
  params: Promise<{ locale: string; slug: string }>;
}

export default function LayoutOrganisasi({ children, params }: Props) {
  return (
    <LayoutOrganisasiApp
      params={params}
      locales={routing.locales}
      muatKonteksOrg={muatKonteksOrg}
      ruangAkses="hadir.akses"
      Pautan={Link}
      togol={<TogolBahasaApp />}
      nav={(konteks, slug) => {
        // Items that name a permission (`perlu`) show only to a role that has it.
        const item = navigasiUntuk(tetapanNavigasi, kebenaran(konteks.peranan));
        return <NavRangkaHadir slug={slug} item={item.map(({ kunci, laluan, ikon }) => ({ kunci, laluan, ikon }))} />;
      }}
    >
      {children}
    </LayoutOrganisasiApp>
  );
}
