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
