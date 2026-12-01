import p from "../pentas.module.css";

interface Props {
  /** Picture with X-ray on: carries the alt text and is the picture left on screen at the end. */
  src: string;
  /** The same screen with X-ray off: decorative, the first frame. */
  srcTanpa: string;
  lebar: number;
  tinggi: number;
  alt: string;
  /** Class of the picture itself (size, radius). */
  kelas: string;
}

// Gambar dua bingkai: bingkai X-ray mati dalam aliran, bingkai X-ray hidup bertindih dan memudar masuk (CSS sahaja).
// Two-frame picture: the X-ray-off frame in flow, the X-ray-on frame stacked on it and faded by CSS only.
export default function GambarXray({ src, srcTanpa, lebar, tinggi, alt, kelas }: Props) {
  return (
    <span className={p.gerak}>
      {/* biome-ignore lint/performance/noImgElement: static screenshots with fixed size from konfig.json */}
      <img
        className={`${kelas} ${p.bingkaiTanpa}`}
        src={srcTanpa}
        width={lebar}
        height={tinggi}
        alt=""
        aria-hidden="true"
        loading="eager"
        fetchPriority="high"
        decoding="async"
      />
      {/* biome-ignore lint/performance/noImgElement: static screenshots with fixed size from konfig.json */}
      <img
        className={`${kelas} ${p.bingkaiHidup}`}
        src={src}
        width={lebar}
        height={tinggi}
        alt={alt}
        loading="eager"
        fetchPriority="high"
        decoding="async"
      />
    </span>
  );
}
