import s from "./bar.module.css";
import TogolBahasa from "./TogolBahasa";

interface Props {
  namaOrg: string;
  logo: string;
}

export default function BarRangka({ namaOrg, logo }: Props) {
  return (
    <header className={s.bar}>
      <div className={s.sisiKiri}>
        {/* biome-ignore lint/performance/noImgElement: logo URL is owner-set (any https host); next/image would need every host whitelisted */}
        {logo && <img src={logo} alt="" width={32} height={32} className={s.logoOrg} />}
        {namaOrg && <span className={s.namaOrg}>{namaOrg}</span>}
      </div>
      <TogolBahasa />
    </header>
  );
}
