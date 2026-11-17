import type { Peranan } from "@rangka/teras";
import s from "./bar.module.css";
import MenuAkaun from "./MenuAkaun";
import TogolBahasa from "./TogolBahasa";

interface Props {
  namaOrg: string;
  logo: string;
  pengguna?: { nama: string; emel: string };
  /** null = signed in but not a member of the organisation */
  peranan?: Peranan | null;
}

export default function BarRangka({ namaOrg, logo, pengguna, peranan }: Props) {
  return (
    <header className={s.bar}>
      <div className={s.sisiKiri}>
        {/* biome-ignore lint/performance/noImgElement: logo URL is owner-set (any https host); next/image would need every host whitelisted */}
        {logo && <img src={logo} alt="" width={32} height={32} className={s.logoOrg} />}
        {namaOrg && <span className={s.namaOrg}>{namaOrg}</span>}
      </div>
      <div className={s.sisiKanan}>
        <TogolBahasa />
        {pengguna && <MenuAkaun nama={pengguna.nama} emel={pengguna.emel} peranan={peranan ?? null} />}
      </div>
    </header>
  );
}
