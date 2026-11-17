// atributMedan.ts — pure: the accessibility attributes a form control gets from its Medan.

export interface PilihanMedan {
  petunjuk?: string;
  ralat?: string;
  wajib?: boolean;
}

export interface AtributMedan {
  id: string;
  /** Hint id first, then error id; only the ones present. */
  "aria-describedby"?: string;
  "aria-invalid"?: true;
  required?: true;
}

export const idPetunjuk = (id: string): string => `${id}-petunjuk`;
export const idRalat = (id: string): string => `${id}-ralat`;

export function adaTeks(nilai: string | undefined): nilai is string {
  return nilai !== undefined && nilai !== "";
}

export function atributMedan(id: string, { petunjuk, ralat, wajib }: PilihanMedan = {}): AtributMedan {
  const atribut: AtributMedan = { id };
  const huraian: string[] = [];
  if (adaTeks(petunjuk)) huraian.push(idPetunjuk(id));
  if (adaTeks(ralat)) {
    huraian.push(idRalat(id));
    atribut["aria-invalid"] = true;
  }
  if (huraian.length > 0) atribut["aria-describedby"] = huraian.join(" ");
  if (wajib === true) atribut.required = true;
  return atribut;
}
