import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { z } from "zod";
import { kunciSkrin, sumberHalaman } from "./templatSkrin";

const POLA_NAMA = /^[a-z][a-z0-9-]{1,29}$/;
const MESEJ_NAMA = "must match ^[a-z][a-z0-9-]{1,29}$";

const dwiBahasa = (maks: number) =>
  z.object({
    ms: z.string().trim().min(1).max(maks).describe("Bahasa Melayu text"),
    en: z.string().trim().min(1).max(maks).describe("English text"),
  });

/** Input of `ciptaSkrin` as a zod raw shape, so the MCP server can reuse it. */
export const bentukCiptaSkrin = {
  aplikasi: z.string().regex(POLA_NAMA, MESEJ_NAMA).describe("Folder name of an existing generated app in apps/"),
  skrin: z.string().regex(POLA_NAMA, MESEJ_NAMA).describe("New screen route segment, e.g. jadual-minggu"),
  keperluan: z
    .array(z.string().regex(/^R\d+$/, "must look like R8"))
    .min(1)
    .describe("Requirement ids the screen implements, e.g. ['R7']"),
  tajuk: dwiBahasa(120).describe("Screen heading in both languages"),
  keterangan: dwiBahasa(300).describe("One-sentence description in both languages"),
};

const skemaInput = z.object(bentukCiptaSkrin);
export type InputCiptaSkrin = z.input<typeof skemaInput>;

type Mesej = Record<string, unknown>;

const laman = (a: string, s: string) => `apps/${a}/src/app/[locale]/${s}/page.tsx`;
const failMesej = (a: string, bahasa: "ms" | "en") => `apps/${a}/mesej/${bahasa}.json`;

async function bacaMesej(akar: string, laluan: string): Promise<Mesej> {
  let data: unknown;
  try {
    data = JSON.parse(await readFile(join(akar, laluan), "utf8"));
  } catch {
    throw new Error(`Cannot read ${laluan}: missing or not valid JSON.`);
  }
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    throw new Error(`${laluan} must hold a JSON object.`);
  }
  return data as Mesej;
}

/** Returns the messages with `skrin.<kunci>` added; throws when the key already exists. */
function tambahKunci(mesej: Mesej, laluan: string, kunci: string, nilai: Mesej): Mesej {
  const skrin = mesej.skrin ?? {};
  if (typeof skrin !== "object" || skrin === null || Array.isArray(skrin)) {
    throw new Error(`"skrin" in ${laluan} is not an object.`);
  }
  if (Object.hasOwn(skrin, kunci)) throw new Error(`${laluan} already has skrin.${kunci}.`);
  return { ...mesej, skrin: { ...skrin, [kunci]: nilai } };
}

const keJson = (data: Mesej) => `${JSON.stringify(data, null, 2)}\n`;

/**
 * Scaffolds one screen in a generated app: the page plus `skrin.<key>` messages in ms.json and en.json.
 * All checks run before the first write, so a refusal leaves the repo untouched.
 */
export async function ciptaSkrin(akar: string, input: InputCiptaSkrin): Promise<{ fail: string[] }> {
  const semak = skemaInput.safeParse(input);
  if (!semak.success) {
    const masalah = semak.error.issues.map((i) => `${i.path.join(".") || "input"}: ${i.message}`).join("; ");
    throw new Error(`Invalid input: ${masalah}`);
  }
  const { aplikasi, skrin, keperluan, tajuk, keterangan } = semak.data;

  const laluanMs = failMesej(aplikasi, "ms");
  const laluanEn = failMesej(aplikasi, "en");
  if (!existsSync(join(akar, "apps", aplikasi, "mesej", "ms.json")) || !existsSync(join(akar, laluanEn))) {
    throw new Error(`App "${aplikasi}" not found: apps/${aplikasi}/mesej/ms.json and en.json must exist.`);
  }
  const laluanHalaman = laman(aplikasi, skrin);
  if (existsSync(join(akar, laluanHalaman))) throw new Error(`${laluanHalaman} already exists.`);

  const kunci = kunciSkrin(skrin);
  const garis = `rangka · ${skrin}`;
  const barisMs = tambahKunci(await bacaMesej(akar, laluanMs), laluanMs, kunci, {
    garis,
    tajuk: tajuk.ms,
    keterangan: keterangan.ms,
  });
  const barisEn = tambahKunci(await bacaMesej(akar, laluanEn), laluanEn, kunci, {
    garis,
    tajuk: tajuk.en,
    keterangan: keterangan.en,
  });

  const mutlakHalaman = join(akar, laluanHalaman);
  await mkdir(dirname(mutlakHalaman), { recursive: true });
  await writeFile(mutlakHalaman, sumberHalaman(skrin, keperluan), "utf8");
  await writeFile(join(akar, laluanMs), keJson(barisMs), "utf8");
  await writeFile(join(akar, laluanEn), keJson(barisEn), "utf8");

  return { fail: [laluanHalaman, laluanMs, laluanEn] };
}
