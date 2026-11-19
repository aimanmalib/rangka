"use client";

import { NavRangkaApp } from "@rangka/aplikasi/kulit/nav";
import type { ItemNavigasi } from "@/domain/navigasi";
import { routing } from "@/i18n/routing";
import Pautan from "./Pautan";

interface Props {
  slug: string;
  /** Already filtered by the member's permissions (`navigasiUntuk`, layout.tsx). */
  item: Pick<ItemNavigasi, "kunci" | "laluan" | "ikon">[];
}

// The shared nav is a client component, so the function prop `Pautan` must be passed from a client module.
export default function NavRangkaHadir({ slug, item }: Props) {
  return <NavRangkaApp ruang="hadir.nav" Pautan={Pautan} locales={routing.locales} slug={slug} item={item} />;
}
