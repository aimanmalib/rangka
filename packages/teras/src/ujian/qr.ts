// FOR TESTS ONLY. Draws a QR matrix as an image and reads it back with an independent decoder (jsqr). `jsqr` is a
// devDependency of this package, so production code must never import this module (export `@rangka/teras/ujian/qr`).

import jsQR from "jsqr";
import { type ArasEcc, matriksQr } from "../qr";

/** Draw the matrix as RGBA: dark modules black, everything else (quiet zone included) white. */
export function lukisRgba(teks: string, ecc: ArasEcc, zon: number, piksel: number) {
  const { data, size } = matriksQr(teks, ecc);
  const sisi = (size + 2 * zon) * piksel;
  const rgba = new Uint8ClampedArray(sisi * sisi * 4).fill(255);
  for (let y = 0; y < sisi; y++) {
    for (let x = 0; x < sisi; x++) {
      const mx = Math.floor(x / piksel) - zon;
      const my = Math.floor(y / piksel) - zon;
      if (data[my]?.[mx] === true) {
        const i = (y * sisi + x) * 4;
        rgba[i] = 0;
        rgba[i + 1] = 0;
        rgba[i + 2] = 0;
      }
    }
  }
  return { rgba, sisi };
}

/** The text jsqr reads from the QR of `teks`, or `undefined` when it finds no code. */
export function nyahkodQr(teks: string, ecc: ArasEcc, zon = 4, piksel = 4): string | undefined {
  const { rgba, sisi } = lukisRgba(teks, ecc, zon, piksel);
  return jsQR(rgba, sisi, sisi)?.data;
}
