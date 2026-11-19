// Guard, refusal panel and shell are shared: see LayoutOrganisasiApp in @rangka/aplikasi. Only the nav is Hadir's own.

import { LayoutOrganisasiApp } from "@rangka/aplikasi/kulit/layout";
import type { ReactNode } from "react";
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
      nav={(_konteks, slug) => {
        // No permission table yet (task 24): every configured item is open to every member.
        const item = navigasiUntuk(tetapanNavigasi, {});
        return <NavRangkaHadir slug={slug} item={item.map(({ kunci, laluan, ikon }) => ({ kunci, laluan, ikon }))} />;
      }}
    >
      {children}
    </LayoutOrganisasiApp>
  );
}
