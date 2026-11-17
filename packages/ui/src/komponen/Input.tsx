// Input.tsx — styled text / time / date / number input. Pass the attributes from Medan with a spread.

import type { ComponentPropsWithRef } from "react";
import s from "./medan.module.css";

interface Props extends Omit<ComponentPropsWithRef<"input">, "type"> {
  type?: "text" | "time" | "date" | "number";
}

export default function Input({ type = "text", className, ...sisa }: Props) {
  return <input {...sisa} type={type} className={className === undefined ? s.kawalan : `${s.kawalan} ${className}`} />;
}
