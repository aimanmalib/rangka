// Pilih.tsx — styled <select> with the same look as Input. Options come from children.

import type { ComponentPropsWithRef } from "react";
import s from "./medan.module.css";

export default function Pilih({ className, ...sisa }: ComponentPropsWithRef<"select">) {
  return <select {...sisa} className={className === undefined ? s.kawalan : `${s.kawalan} ${className}`} />;
}
