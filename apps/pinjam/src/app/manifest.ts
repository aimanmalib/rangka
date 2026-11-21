import { manifestDari } from "@rangka/aplikasi";
import type { MetadataRoute } from "next";
import { konfig } from "@/konfig";

export default function manifest(): MetadataRoute.Manifest {
  return manifestDari(konfig);
}
