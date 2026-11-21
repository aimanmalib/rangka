// Pintu masuk klien X-ray: "@rangka/aplikasi/xray". Modul klien tidak boleh mengimport barel pelayan "@rangka/aplikasi/kulit".
// Client entry of X-ray. A client module must not import the server barrel "@rangka/aplikasi/kulit".

export type { NamaAplikasiXRay } from "./jenis";
export { default as TogolXRay } from "./TogolXRay";
export { default as XRay } from "./XRay";
