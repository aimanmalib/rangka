import { index, integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

// ---------------------------------------------------------------------------
// better-auth core tables
// JS property names match exactly what better-auth expects.
// SQL table names use Malay equivalents.
// ---------------------------------------------------------------------------

export const pengguna = sqliteTable("pengguna", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: integer("email_verified", { mode: "boolean" }).notNull(),
  image: text("image"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});

export const sesi = sqliteTable("sesi", {
  id: text("id").primaryKey(),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
  token: text("token").notNull().unique(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => pengguna.id, { onDelete: "cascade" }),
});

export const akaun = sqliteTable("akaun", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => pengguna.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: integer("access_token_expires_at", {
    mode: "timestamp_ms",
  }),
  refreshTokenExpiresAt: integer("refresh_token_expires_at", {
    mode: "timestamp_ms",
  }),
  scope: text("scope"),
  password: text("password"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});

export const pengesahan = sqliteTable("pengesahan", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }),
});

// ---------------------------------------------------------------------------
// Application tables
// ---------------------------------------------------------------------------

export const organisasi = sqliteTable("organisasi", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  nama: text("nama").notNull(),
  dicipta_pada: integer("dicipta_pada", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const ahli = sqliteTable(
  "ahli",
  {
    organisasi_id: text("organisasi_id")
      .notNull()
      .references(() => organisasi.id, { onDelete: "cascade" }),
    pengguna_id: text("pengguna_id")
      .notNull()
      .references(() => pengguna.id, { onDelete: "cascade" }),
    peranan: text("peranan", {
      enum: ["pentadbir", "staf", "pengguna"],
    }).notNull(),
    dicipta_pada: integer("dicipta_pada", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (t) => [primaryKey({ columns: [t.organisasi_id, t.pengguna_id] })],
);

export const tetapan = sqliteTable("tetapan", {
  organisasi_id: text("organisasi_id")
    .primaryKey()
    .references(() => organisasi.id, { onDelete: "cascade" }),
  data: text("data", { mode: "json" }).notNull().$type<Record<string, unknown>>(),
  dikemas_kini_pada: integer("dikemas_kini_pada", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const audit = sqliteTable(
  "audit",
  {
    id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
    organisasi_id: text("organisasi_id")
      .notNull()
      .references(() => organisasi.id, { onDelete: "cascade" }),
    // Nullable — log entries survive user deletion
    aktor_id: text("aktor_id"),
    tindakan: text("tindakan").notNull(),
    sasaran: text("sasaran").notNull(),
    butiran: text("butiran", { mode: "json" }).$type<Record<string, unknown> | null>(),
    pada: integer("pada", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [index("audit_org_pada_idx").on(t.organisasi_id, t.pada)],
);

// ---------------------------------------------------------------------------
// Demo tenants (spec `demo`). Instants are plain integer epoch ms (they are compared and subtracted),
// unlike the Date-mode columns above.
// ---------------------------------------------------------------------------

/**
 * One template organisation per TEMPLATE KEY and the instant its relative times were seeded. Written once by the seed.
 * The column is still called `aplikasi` (renaming a primary key would rebuild the table): it holds the template key.
 * The default template of an app has the app name as its key; a template that a demo button names has that key.
 */
export const demoTemplat = sqliteTable("demo_templat", {
  aplikasi: text("aplikasi").primaryKey(),
  organisasi_id: text("organisasi_id")
    .notNull()
    .references(() => organisasi.id, { onDelete: "restrict" }),
  disemai_pada: integer("disemai_pada").notNull(),
});

/** Marks an organisation as a demo tenant, with its expiry. A slug pattern alone never decides this. */
export const demoOrganisasi = sqliteTable(
  "demo_organisasi",
  {
    organisasi_id: text("organisasi_id")
      .primaryKey()
      .references(() => organisasi.id, { onDelete: "cascade" }),
    aplikasi: text("aplikasi").notNull(),
    // Template key the tenant was cloned from. NULL (rows written before the column existed) means the app's default template.
    templat: text("templat"),
    dicipta_pada: integer("dicipta_pada").notNull(),
    tamat_pada: integer("tamat_pada").notNull(),
  },
  (t) => [index("demo_organisasi_tamat_idx").on(t.tamat_pada)],
);

/** Lets the sweep delete demo users: `ahli` cascades from the user, not to it. */
export const demoPengguna = sqliteTable("demo_pengguna", {
  pengguna_id: text("pengguna_id")
    .primaryKey()
    .references(() => pengguna.id, { onDelete: "cascade" }),
  organisasi_id: text("organisasi_id")
    .notNull()
    .references(() => organisasi.id, { onDelete: "cascade" }),
  peranan: text("peranan", { enum: ["pentadbir", "staf", "pengguna"] }).notNull(),
});

/** Rate-limit counter per keyed hash of (app, address) and window index. Holds no address. */
export const demoHad = sqliteTable(
  "demo_had",
  {
    kunci: text("kunci").notNull(),
    tetingkap: integer("tetingkap").notNull(),
    bil: integer("bil").notNull(),
  },
  (t) => [primaryKey({ columns: [t.kunci, t.tetingkap] })],
);
