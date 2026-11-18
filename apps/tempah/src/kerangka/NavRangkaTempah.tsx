"use client";

import { NavRangkaApp } from "@rangka/aplikasi/kulit/nav";
import type { LencanaNav } from "@rangka/ui/kerangka";
import type { ItemNavigasi } from "@/domain/navigasi";
import { routing } from "@/i18n/routing";
import Pautan from "./Pautan";

interface Props {
  slug: string;
  /** Already filtered by the user's permissions (`navigasiUntuk`, layout.tsx). */
  item: Pick<ItemNavigasi, "kunci" | "laluan" | "ikon">[];
  /** Count pills by item key, already translated by the layout. */
  lencana?: Readonly<Record<string, LencanaNav>>;
}

// The shared nav is a client component, so the function prop `Pautan` must be passed from a client module.
export default function NavRangkaTempah({ slug, item, lencana = {} }: Props) {
  return (
    <NavRangkaApp
      ruang="tempah.tab"
      Pautan={Pautan}
      locales={routing.locales}
      slug={slug}
      item={item}
      lencana={lencana}
    />
  );
}
