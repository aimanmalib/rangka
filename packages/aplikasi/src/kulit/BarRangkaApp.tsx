// Server-safe: the shared skeleton bar with the app's language toggle (a slot) and, once signed in, the account menu.

import type { Peranan } from "@rangka/teras";
import { BarRangka } from "@rangka/ui/kerangka";
import type { ReactNode } from "react";
import { MenuAkaunApp } from "../akaun";
import TogolXRay from "../xray/TogolXRay";

export interface PropsBarRangkaApp {
  /** Organisation name. The sign-in page and the refusal panel may show no organisation data, so they pass the app name instead. */
  namaOrg?: string;
  logo?: string;
  pengguna?: { nama: string; emel: string };
  /** null = signed in but not a member of the organisation */
  peranan?: Peranan | null;
  /** The app's own language toggle element (a client component of the app). */
  togol: ReactNode;
}

export function BarRangkaApp({
  namaOrg = "",
  logo = "",
  pengguna,
  peranan = null,
  togol,
}: PropsBarRangkaApp): ReactNode {
  return (
    <BarRangka namaOrg={namaOrg} logo={logo}>
      {togol}
      <TogolXRay />
      {pengguna && <MenuAkaunApp nama={pengguna.nama} emel={pengguna.emel} peranan={peranan} />}
    </BarRangka>
  );
}
