// The one Hadir layout for every page under /[locale]/o/<slug>. Guard, refusal panel and shell are shared: see
// LayoutOrganisasiApp in @rangka/aplikasi. Only the nav is Hadir's own. The two route groups call this: `(biasa)` as is
// (content at most 960 px), `(penuh)` with `lebarPenuh` (the projector page uses the whole width).

import { LayoutOrganisasiApp } from "@rangka/aplikasi/kulit/layout";
import type { ReactNode } from "react";
import { kebenaran } from "@/domain/izin";
import { navigasiUntuk } from "@/domain/navigasi";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { tetapanNavigasi } from "@/konfig";
import { muatKonteksOrg } from "@/lib/pelayan";
import NavRangkaHadir from "./NavRangkaHadir";
import TogolBahasaApp from "./TogolBahasaApp";

export interface PropsLayoutHadir {
  children: ReactNode;
  params: Promise<{ locale: string; slug: string }>;
  /** Content column without the 960 px cap. */
  lebarPenuh?: boolean;
}

export default function LayoutHadir({ children, params, lebarPenuh }: PropsLayoutHadir) {
  return (
    <LayoutOrganisasiApp
      params={params}
      locales={routing.locales}
      muatKonteksOrg={muatKonteksOrg}
      ruangAkses="hadir.akses"
      Pautan={Link}
      togol={<TogolBahasaApp />}
      lebarPenuh={lebarPenuh}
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
