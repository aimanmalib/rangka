// Hadir tables. Timestamps are integer epoch milliseconds (plain numbers, so raw SQL can compare and bind them).
// Teras tables are referenced through the shared schema; Hadir has its own migration journal.
// The session table is `sesi_hadir` because teras already owns a table named `sesi` (the login session).

import { skema } from "@rangka/teras/pelayan";
import { sql } from "drizzle-orm";
import { check, foreignKey, index, integer, primaryKey, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

const { organisasi, pengguna } = skema;

export const statusSesi = ["dibuka", "ditutup"] as const;
export type StatusSesi = (typeof statusSesi)[number];

export const statusKehadiran = ["hadir", "lewat"] as const;
export type StatusKehadiranDb = (typeof statusKehadiran)[number];

export const sesiHadir = sqliteTable(
  "sesi_hadir",
  {
    id: text("id").primaryKey(),
    organisasi_id: text("organisasi_id")
      .notNull()
      .references(() => organisasi.id, { onDelete: "restrict" }),
    tajuk: text("tajuk").notNull(),
    // A `kunci` from `jenisSesi` in Hadir settings. Not a foreign key: that list is JSON.
    jenis: text("jenis").notNull(),
    pembuka_id: text("pembuka_id")
      .notNull()
      .references(() => pengguna.id),
    // UTC instants.
    mula: integer("mula", { mode: "number" }).notNull(),
    panjang_minit: integer("panjang_minit", { mode: "number" }).notNull(),
    status: text("status", { enum: statusSesi }).notNull(),
    tamat: integer("tamat", { mode: "number" }),
    // Snapshot of the settings at the moment the sesi was opened.
    panjang_kod: integer("panjang_kod", { mode: "number" }).notNull(),
    saat_putaran: integer("saat_putaran", { mode: "number" }).notNull(),
    grace: integer("grace", { mode: "number" }).notNull(),
    had_salah: integer("had_salah", { mode: "number" }).notNull(),
    saat_kunci: integer("saat_kunci", { mode: "number" }).notNull(),
    lewat_minit: integer("lewat_minit", { mode: "number" }).notNull(),
  },
  (t) => [
    // Target of the composite foreign keys of the child tables.
    uniqueIndex("sesi_hadir_org_id_uq").on(t.organisasi_id, t.id),
    index("sesi_hadir_org_status_mula_idx").on(t.organisasi_id, t.status, t.mula),
    index("sesi_hadir_org_mula_idx").on(t.organisasi_id, t.mula),
    check("sesi_hadir_panjang_minit_ck", sql`${t.panjang_minit} > 0`),
    check("sesi_hadir_status_ck", sql`${t.status} IN ('dibuka', 'ditutup')`),
    check(
      "sesi_hadir_tamat_ck",
      sql`(${t.status} = 'dibuka' AND ${t.tamat} IS NULL) OR (${t.status} = 'ditutup' AND ${t.tamat} IS NOT NULL AND ${t.tamat} >= ${t.mula})`,
    ),
    check("sesi_hadir_panjang_kod_ck", sql`${t.panjang_kod} > 0`),
    check("sesi_hadir_saat_putaran_ck", sql`${t.saat_putaran} > 0`),
    check("sesi_hadir_grace_ck", sql`${t.grace} IN (0, 1)`),
    check("sesi_hadir_had_salah_ck", sql`${t.had_salah} > 0`),
    check("sesi_hadir_saat_kunci_ck", sql`${t.saat_kunci} > 0`),
    check("sesi_hadir_lewat_minit_ck", sql`${t.lewat_minit} >= 0`),
  ],
);

/** Expected-list snapshot of a sesi (R5). */
export const jangkaan = sqliteTable(
  "jangkaan",
  {
    sesi_id: text("sesi_id").notNull(),
    pengguna_id: text("pengguna_id")
      .notNull()
      .references(() => pengguna.id),
    organisasi_id: text("organisasi_id").notNull(),
  },
  (t) => [
    primaryKey({ name: "jangkaan_pk", columns: [t.sesi_id, t.pengguna_id] }),
    foreignKey({
      name: "jangkaan_sesi_fk",
      columns: [t.organisasi_id, t.sesi_id],
      foreignColumns: [sesiHadir.organisasi_id, sesiHadir.id],
    }).onDelete("restrict"),
  ],
);

export const kehadiran = sqliteTable(
  "kehadiran",
  {
    id: text("id").primaryKey(),
    organisasi_id: text("organisasi_id").notNull(),
    sesi_id: text("sesi_id").notNull(),
    pengguna_id: text("pengguna_id")
      .notNull()
      .references(() => pengguna.id),
    status: text("status", { enum: statusKehadiran }).notNull(),
    // Check-in instant (UTC).
    pada: integer("pada", { mode: "number" }).notNull(),
    // On the expected list at that moment, so "x" is a plain count.
    dijangka: integer("dijangka", { mode: "boolean" }).notNull(),
    manual: integer("manual", { mode: "boolean" }).notNull(),
    ditanda_oleh: text("ditanda_oleh").references(() => pengguna.id),
  },
  (t) => [
    foreignKey({
      name: "kehadiran_sesi_fk",
      columns: [t.organisasi_id, t.sesi_id],
      foreignColumns: [sesiHadir.organisasi_id, sesiHadir.id],
    }).onDelete("restrict"),
    // The double-count guard (R7).
    uniqueIndex("kehadiran_sesi_pengguna_uq").on(t.sesi_id, t.pengguna_id),
    index("kehadiran_org_pengguna_pada_idx").on(t.organisasi_id, t.pengguna_id, t.pada),
    index("kehadiran_sesi_status_idx").on(t.sesi_id, t.status),
    check("kehadiran_status_ck", sql`${t.status} IN ('hadir', 'lewat')`),
    check("kehadiran_manual_ck", sql`${t.manual} = (${t.ditanda_oleh} IS NOT NULL)`),
  ],
);

/** The code of one window of one open sesi (R6). Erased when the sesi closes. */
export const kodTetingkap = sqliteTable(
  "kod_tetingkap",
  {
    sesi_id: text("sesi_id").notNull(),
    tetingkap: integer("tetingkap", { mode: "number" }).notNull(),
    organisasi_id: text("organisasi_id").notNull(),
    // UTC start of the window.
    bermula_pada: integer("bermula_pada", { mode: "number" }).notNull(),
    kod: text("kod").notNull(),
    dicipta_pada: integer("dicipta_pada", { mode: "number" }).notNull(),
  },
  (t) => [
    primaryKey({ name: "kod_tetingkap_pk", columns: [t.sesi_id, t.tetingkap] }),
    foreignKey({
      name: "kod_tetingkap_sesi_fk",
      columns: [t.organisasi_id, t.sesi_id],
      foreignColumns: [sesiHadir.organisasi_id, sesiHadir.id],
    }).onDelete("restrict"),
    check("kod_tetingkap_tetingkap_ck", sql`${t.tetingkap} >= 0`),
    // Digits only and not empty. The exact length is checked by the service.
    check("kod_tetingkap_kod_ck", sql`${t.kod} <> '' AND ${t.kod} NOT GLOB '*[^0-9]*'`),
  ],
);

/** Wrong-attempt counter per person per sesi (R8). Holds no code. */
export const cubaanKod = sqliteTable(
  "cubaan_kod",
  {
    sesi_id: text("sesi_id").notNull(),
    pengguna_id: text("pengguna_id")
      .notNull()
      .references(() => pengguna.id),
    organisasi_id: text("organisasi_id").notNull(),
    bil: integer("bil", { mode: "number" }).notNull(),
    kunci_hingga: integer("kunci_hingga", { mode: "number" }),
    dikemas_kini_pada: integer("dikemas_kini_pada", { mode: "number" }).notNull(),
  },
  (t) => [
    primaryKey({ name: "cubaan_kod_pk", columns: [t.sesi_id, t.pengguna_id] }),
    foreignKey({
      name: "cubaan_kod_sesi_fk",
      columns: [t.organisasi_id, t.sesi_id],
      foreignColumns: [sesiHadir.organisasi_id, sesiHadir.id],
    }).onDelete("restrict"),
    check("cubaan_kod_bil_ck", sql`${t.bil} >= 0`),
  ],
);

/** Hadir settings per organisation (separate from teras `tetapan`, which strips unknown keys). */
export const tetapanHadir = sqliteTable("tetapan_hadir", {
  organisasi_id: text("organisasi_id")
    .primaryKey()
    .references(() => organisasi.id, { onDelete: "cascade" }),
  data: text("data", { mode: "json" }).notNull().$type<Record<string, unknown>>(),
  dikemas_kini_pada: integer("dikemas_kini_pada", { mode: "number" }).notNull(),
});
