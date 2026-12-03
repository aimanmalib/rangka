// Tempah part of the demo clone (demo R2). Copies the Tempah rows of the template organisation into a new demo
// organisation, inside the transaction that `klonTenan` opened.
//
// Instants move by WHOLE LOCAL DAYS of the organisation zone (`anjakanDariAsal`: the date the day grid opens on at the
// copy's creation instant minus the
// local date of the template's earliest tempahan; then `anjakHariTempatan`), so a tempahan keeps its
// local clock time and so its slot boundaries. The weekday is not kept (the shift is a number of days, not of weeks),
// except that a booking of an open day never lands on a closed day: when the one shift would do that, each open date keeps
// its place in the sequence of open days instead (`anjakanIkutHari`).
// Relative order is kept, so the overlap triggers hold, with one exception: a tempahan that lands inside the hour a
// spring-forward change skips is moved to the same minute after the gap, and two neighbours there could then overlap.
// School hours are far from the usual change time, and the trigger would abort the whole clone rather than store an overlap.

import { anjakHariTempatan, hariPenuh, tarikhDiZon } from "@rangka/teras";
import { bacaTetapan, type KonteksKlon, type TxDemo } from "@rangka/teras/pelayan";
import { asc, eq, min } from "drizzle-orm";
import { sumber, tempahan, tetapanTempah } from "../db/skema";
import { anjakanDariAsal, anjakanHariBuka, anjakanIkutHari } from "../domain/hariBuka";
import { tarikhGridDibuka } from "../domain/paparan";
import { bacaTetapanTempah } from "../servis/tetapan";

export interface HasilKlonTempah {
  sumber: number;
  tempahan: number;
  /** Template tempahan not copied because the booker is not a member of the template (see `klonTempah`). */
  dilangkau: number;
}

/**
 * Copy `tetapan_tempah`, `sumber` and `tempahan`. Every row gets a new id and the new organisation id.
 * `sumber_id`, `pengguna_id` and `diputuskan_oleh` are remapped through the maps of the clone.
 *
 * A template tempahan whose booker is not a member of the template (a user removed from the organisation later) is
 * SKIPPED and counted in `dilangkau`: no user is invented for it. A `diputuskan_oleh` that is not a member becomes null,
 * because that column may be empty and the tempahan itself is still valid.
 */
export async function klonTempah(tx: TxDemo, ctx: KonteksKlon): Promise<HasilKlonTempah> {
  // The shift puts day 0 of the template on the date the day grid opens on at the copy's creation instant
  // (`tarikhGridDibuka`, the rule of the page itself). Day 0 is read from the DATA: the local date of the earliest
  // template tempahan (any status). With no tempahan it falls back to the first open date on or after the seed date.
  // The copy has the template's settings, so the template's opening hours and Tempah settings are the copy's too.
  const { waktuOperasi } = await bacaTetapan(tx, ctx.templatOrgId);
  const tempah = await bacaTetapanTempah(tx, ctx.templatOrgId);
  const [awal] = await tx
    .select({ mula: min(tempahan.mula) })
    .from(tempahan)
    .where(eq(tempahan.organisasi_id, ctx.templatOrgId));
  const tarikhKlon = tarikhGridDibuka({
    sekarang: new Date(ctx.sekarang),
    zon: ctx.zon,
    waktuOperasi,
    panjangSlotMinit: tempah.panjangSlotMinit,
    hariKeHadapan: tempah.hariKeHadapan,
  }).tarikh;
  const hariAnjak =
    (awal?.mula == null
      ? anjakanHariBuka(tarikhDiZon(new Date(ctx.disemaiPada), ctx.zon), tarikhKlon, waktuOperasi)
      : anjakanDariAsal(tarikhDiZon(new Date(awal.mula), ctx.zon), tarikhKlon, waktuOperasi)) ?? hariPenuh(ctx.delta); // no open weekday at all: keep the plain whole-day shift
  const geser = (t: number): number => anjakHariTempatan(t, hariAnjak, ctx.zon);

  const [tetapanAsal] = await tx
    .select()
    .from(tetapanTempah)
    .where(eq(tetapanTempah.organisasi_id, ctx.templatOrgId))
    .limit(1);
  if (tetapanAsal !== undefined) {
    await tx.insert(tetapanTempah).values({
      organisasi_id: ctx.baharuOrgId,
      data: tetapanAsal.data,
      dikemas_kini_pada: geser(tetapanAsal.dikemas_kini_pada),
    });
  }

  const sumberAsal = await tx
    .select()
    .from(sumber)
    .where(eq(sumber.organisasi_id, ctx.templatOrgId))
    .orderBy(asc(sumber.dicipta_pada), asc(sumber.id));
  const petaSumber = new Map<string, string>();
  const sumberBaharu = sumberAsal.map((s) => {
    const id = ctx.baruId();
    petaSumber.set(s.id, id);
    return {
      ...s,
      id,
      organisasi_id: ctx.baharuOrgId,
      dicipta_pada: geser(s.dicipta_pada),
      dikemas_kini_pada: geser(s.dikemas_kini_pada),
    };
  });
  if (sumberBaharu.length > 0) await tx.insert(sumber).values(sumberBaharu);

  const tempahanAsal = await tx
    .select()
    .from(tempahan)
    .where(eq(tempahan.organisasi_id, ctx.templatOrgId))
    .orderBy(asc(tempahan.mula), asc(tempahan.id));
  const tempahanBaharu: (typeof tempahan.$inferInsert)[] = [];
  let dilangkau = 0;
  // Per template date: the plain shift, unless it would put a booking of an open day on a closed day (see `anjakanIkutHari`).
  const { hari: hariIkutTarikh } = anjakanIkutHari(
    tempahanAsal.map((t) => tarikhDiZon(new Date(t.mula), ctx.zon)),
    hariAnjak,
    waktuOperasi,
  );
  for (const t of tempahanAsal) {
    const sumberId = petaSumber.get(t.sumber_id);
    const penggunaId = ctx.peta.pengguna.get(t.pengguna_id);
    if (sumberId === undefined || penggunaId === undefined) {
      dilangkau += 1;
      continue;
    }
    const gesermula = (x: number): number =>
      anjakHariTempatan(x, hariIkutTarikh.get(tarikhDiZon(new Date(t.mula), ctx.zon)) ?? hariAnjak, ctx.zon);
    tempahanBaharu.push({
      ...t,
      id: ctx.baruId(),
      organisasi_id: ctx.baharuOrgId,
      sumber_id: sumberId,
      pengguna_id: penggunaId,
      diputuskan_oleh: t.diputuskan_oleh === null ? null : (ctx.peta.pengguna.get(t.diputuskan_oleh) ?? null),
      mula: gesermula(t.mula),
      tamat: gesermula(t.tamat),
      dicipta_pada: geser(t.dicipta_pada),
      dikemas_kini_pada: geser(t.dikemas_kini_pada),
    });
  }
  if (tempahanBaharu.length > 0) await tx.insert(tempahan).values(tempahanBaharu);

  return { sumber: sumberBaharu.length, tempahan: tempahanBaharu.length, dilangkau };
}
