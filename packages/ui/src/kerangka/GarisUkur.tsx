import s from "./garisUkur.module.css";

interface Props {
  label: string;
}

export default function GarisUkur({ label }: Props) {
  return (
    <>
      <svg className={s.garisUkur} width="100%" height="12" aria-hidden="true" focusable="false">
        <line x1="0" y1="6" x2="100%" y2="6" />
        <line x1="0.5" y1="1" x2="0.5" y2="11" />
        <line x1="100%" y1="1" x2="100%" y2="11" transform="translate(-0.5 0)" />
      </svg>
      <span className={s.garisanLabel}>{label}</span>
    </>
  );
}
