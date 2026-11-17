// Tempah tables. Timestamps are integer epoch milliseconds (plain numbers, so raw SQL can compare and bind them).
// Teras tables are referenced through the shared schema; Tempah has its own migration journal.

import { skema } from "@rangka/teras/pelayan";
import { sql } from "drizzle-orm";
import { check, foreignKey, index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

const { organisasi, pengguna } = skema;

/** Every status a tempahan can have. Which ones block a slot is decided in the domain layer. */
export const semuaStatus = ["menunggu", "diluluskan", "ditolak", "dibatalkan"] as const;
export type StatusTempahan = (typeof semuaStatus)[number];

export const sumber = sqliteTable(
  "sumber",
  {
    id: text("id").primaryKey(),
    organisasi_id: text("organisasi_id")
      .notNull()
      .references(() => organisasi.id, { onDelete: "restrict" }),
    nama_ms: text("nama_ms").notNull(),
    nama_en: text("nama_en").notNull(),
    // A `kunci` from `jenisSumber` in Tempah settings. Not a foreign key: that list is JSON.
    jenis: text("jenis").notNull(),
    kapasiti: integer("kapasiti", { mode: "number" }),
    aktif: integer("aktif", { mode: "boolean" }).notNull(),
    dicipta_pada: integer("dicipta_pada", { mode: "number" }).notNull(),
    dikemas_kini_pada: integer("dikemas_kini_pada", { mode: "number" }).notNull(),
  },
  (t) => [
    // Target of the composite foreign key on tempahan.
    uniqueIndex("sumber_org_id_uq").on(t.organisasi_id, t.id),
    index("sumber_org_aktif_idx").on(t.organisasi_id, t.aktif),
    check("sumber_kapasiti_ck", sql`${t.kapasiti} IS NULL OR ${t.kapasiti} > 0`),
  ],
);

export const tempahan = sqliteTable(
  "tempahan",
  {
    id: text("id").primaryKey(),
    organisasi_id: text("organisasi_id").notNull(),
    sumber_id: text("sumber_id").notNull(),
    pengguna_id: text("pengguna_id")
      .notNull()
      .references(() => pengguna.id),
    // UTC instants. No local date is stored.
    mula: integer("mula", { mode: "number" }).notNull(),
    tamat: integer("tamat", { mode: "number" }).notNull(),
    tajuk: text("tajuk"),
    catatan: text("catatan"),
    status: text("status", { enum: semuaStatus }).notNull(),
    sebab_tolak: text("sebab_tolak"),
    diputuskan_oleh: text("diputuskan_oleh"),
    dicipta_pada: integer("dicipta_pada", { mode: "number" }).notNull(),
    dikemas_kini_pada: integer("dikemas_kini_pada", { mode: "number" }).notNull(),
  },
  (t) => [
    // A tempahan cannot point at another organisation's sumber.
    foreignKey({
      name: "tempahan_sumber_fk",
      columns: [t.organisasi_id, t.sumber_id],
      foreignColumns: [sumber.organisasi_id, sumber.id],
    }).onDelete("restrict"),
    check("tempahan_masa_ck", sql`${t.tamat} > ${t.mula}`),
    check("tempahan_status_ck", sql`${t.status} IN ('menunggu', 'diluluskan', 'ditolak', 'dibatalkan')`),
    index("tempahan_sumber_mula_idx").on(t.organisasi_id, t.sumber_id, t.mula),
    index("tempahan_pengguna_mula_idx").on(t.organisasi_id, t.pengguna_id, t.mula),
    index("tempahan_status_mula_idx").on(t.organisasi_id, t.status, t.mula),
  ],
);

export const tetapanTempah = sqliteTable("tetapan_tempah", {
  organisasi_id: text("organisasi_id")
    .primaryKey()
    .references(() => organisasi.id, { onDelete: "cascade" }),
  data: text("data", { mode: "json" }).notNull().$type<Record<string, unknown>>(),
  dikemas_kini_pada: integer("dikemas_kini_pada", { mode: "number" }).notNull(),
});
