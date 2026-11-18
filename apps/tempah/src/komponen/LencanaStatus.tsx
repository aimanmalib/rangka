// Status label of a tempahan. Always text; the tint only supports it (R9). Server component.

import type { StatusTempahan } from "@/db/skema";
import s from "./lencanaStatus.module.css";

interface Props {
  status: StatusTempahan;
  /** The translated label (`status.*`). */
  label: string;
}

export default function LencanaStatus({ status, label }: Props) {
  return <span className={`${s.lencana} ${s[status]}`}>{label}</span>;
}
