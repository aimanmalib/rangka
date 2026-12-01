import p from "../pentas.module.css";

interface Props {
  src: string;
  lebar: number;
  tinggi: number;
  alt: string;
  /** Hero picture: loaded at once. Others are lazy. */
  segera?: boolean;
  /** Only the frame on the stage may carry the one floating shadow. */
  terapung?: boolean;
}

// Bingkai telefon CSS: bezel dakwat dengan gambar skrin di dalam.
// CSS phone frame: a dakwat bezel around the screenshot.
export default function TelefonBingkai({ src, lebar, tinggi, alt, segera = false, terapung = false }: Props) {
  return (
    <div className={terapung ? `${p.telefon} ${p.terapung}` : p.telefon}>
      {/* biome-ignore lint/performance/noImgElement: static screenshots with fixed size from konfig.json */}
      <img
        className={p.gambarTelefon}
        src={src}
        width={lebar}
        height={tinggi}
        alt={alt}
        loading={segera ? "eager" : "lazy"}
        fetchPriority={segera ? "high" : undefined}
        decoding="async"
      />
    </div>
  );
}
