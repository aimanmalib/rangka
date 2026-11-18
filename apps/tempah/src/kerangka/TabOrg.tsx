// Tab row at the top of the organisation pages: day grid, my bookings and, for a role that may use them, approvals
// (with the number of waiting requests as text) and settings. A plain row of links; the shell's navigation bar is not used here.

import { getTranslations } from "next-intl/server";
import type { Kebenaran } from "@/domain/izin";
import { pautanOrg } from "@/domain/senarai";
import { Link } from "@/i18n/navigation";
import { dapatDb } from "@/lib/pelayan";
import { bilMenunggu } from "@/servis/tempahanKelulusan";
import s from "./tabOrg.module.css";

export type TabSemasa = "hari" | "saya" | "kelulusan" | "tetapan";

interface Props {
  slug: string;
  semasa: TabSemasa;
  kebenaran: Pick<Kebenaran, "urusSemua" | "urusTetapan">;
  organisasiId: string;
  aktorId: string;
  /** The page's own reading of the clock, so the count and the list agree. */
  sekarang: Date;
}

export default async function TabOrg({ slug, semasa, kebenaran, organisasiId, aktorId, sekarang }: Props) {
  const t = await getTranslations("tempah.tab");
  let bil = 0;
  if (kebenaran.urusSemua) bil = await bilMenunggu(await dapatDb(), { organisasiId, aktorId, sekarang });

  const item = [
    { kunci: "hari" as const, href: pautanOrg(slug), label: t("hari") },
    { kunci: "saya" as const, href: pautanOrg(slug, "saya"), label: t("saya") },
    ...(kebenaran.urusSemua
      ? [
          {
            kunci: "kelulusan" as const,
            href: pautanOrg(slug, "kelulusan"),
            label: bil > 0 ? t("kelulusanBil", { bil }) : t("kelulusan"),
          },
        ]
      : []),
    ...(kebenaran.urusTetapan
      ? [{ kunci: "tetapan" as const, href: pautanOrg(slug, "tetapan"), label: t("tetapan") }]
      : []),
  ];

  return (
    <nav aria-label={t("label")}>
      <ul className={s.senarai}>
        {item.map((i) => (
          <li key={i.kunci}>
            <Link
              href={i.href}
              className={`${s.tab} ${i.kunci === semasa ? s.semasa : ""}`}
              aria-current={i.kunci === semasa ? "page" : undefined}
            >
              {i.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
