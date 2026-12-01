import { useTranslations } from "next-intl";
import s from "../laman.module.css";

interface Props {
  /** Width and height in px. */
  saiz: number;
}

// Tanda jenama Rangka: geometri sama dengan docs/images/logo.svg (papan, bingkai terbuka, garis ukur dengan hujung).
// The Rangka brand mark: same geometry as docs/images/logo.svg (papan field, open frame, measuring line with end ticks).
export default function TandaJenama({ saiz }: Props) {
  const t = useTranslations("laman");

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      width={saiz}
      height={saiz}
      fill="none"
      role="img"
      aria-label={t("tandaJenama")}
      className={s.tanda}
    >
      <rect width="512" height="512" rx="96" className={s.tandaLatar} />
      <g className={s.tandaGaris} strokeWidth="28" strokeLinecap="square" strokeLinejoin="miter">
        <path d="M152 172V420H360V172" />
        <path d="M152 296H360" />
      </g>
      <g className={s.tandaGaris} strokeWidth="20" strokeLinecap="butt">
        <path d="M152 116H360" />
        <path d="M152 92V140" />
        <path d="M360 92V140" />
      </g>
    </svg>
  );
}
