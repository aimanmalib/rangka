// Guard, refusal panel and shell are shared: see LayoutOrganisasiApp in @rangka/aplikasi. Only the nav is Tempah's own.

import { LayoutOrganisasiApp } from "@rangka/aplikasi/kulit/layout";
import type { LencanaNav } from "@rangka/ui/kerangka";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { kebenaran } from "@/domain/izin";
import { navigasiUntuk } from "@/domain/navigasi";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import NavRangkaTempah from "@/kerangka/NavRangkaTempah";
import TogolBahasaApp from "@/kerangka/TogolBahasaApp";
import { tetapanNavigasi } from "@/konfig";
import { dapatDb, muatKonteksOrg } from "@/lib/pelayan";
import { bilMenunggu } from "@/servis/tempahanKelulusan";

/** The navigation item that carries the waiting count. Its permission comes from konfig.json (`perlu`). */
const kunciKelulusan = "kelulusan";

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
      ruangAkses="tempah.akses"
      Pautan={Link}
      togol={<TogolBahasaApp />}
      nav={async ({ pengguna, organisasi, peranan }, slug) => {
        const izin = kebenaran(peranan);
        const item = navigasiUntuk(tetapanNavigasi, izin);

        // Waiting count for the approvals badge, only for a role that may decide (the service refuses anyone else).
        const lencana: Record<string, LencanaNav> = {};
        if (izin.urusSemua && item.some((i) => i.kunci === kunciKelulusan)) {
          const bil = await bilMenunggu(await dapatDb(), {
            organisasiId: organisasi.id,
            aktorId: pengguna.id,
            sekarang: new Date(),
          });
          if (bil > 0) {
            const t = await getTranslations("tempah.tab");
            lencana[kunciKelulusan] = { teks: String(bil), label: t("menungguBil", { bil }) };
          }
        }

        return (
          <NavRangkaTempah
            slug={slug}
            item={item.map(({ kunci, laluan, ikon }) => ({ kunci, laluan, ikon }))}
            lencana={lencana}
          />
        );
      }}
    >
      {children}
    </LayoutOrganisasiApp>
  );
}
