// TeksTersembunyi.tsx — text for screen readers only (visually hidden, still in the accessibility tree).

import type { ReactNode } from "react";
import s from "./tersembunyi.module.css";

interface Props {
  children: ReactNode;
}

export default function TeksTersembunyi({ children }: Props) {
  return <span className={s.tersembunyi}>{children}</span>;
}
