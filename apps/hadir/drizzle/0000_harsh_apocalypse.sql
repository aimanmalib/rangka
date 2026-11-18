CREATE TABLE `cubaan_kod` (
	`sesi_id` text NOT NULL,
	`pengguna_id` text NOT NULL,
	`organisasi_id` text NOT NULL,
	`bil` integer NOT NULL,
	`kunci_hingga` integer,
	`dikemas_kini_pada` integer NOT NULL,
	PRIMARY KEY(`sesi_id`, `pengguna_id`),
	FOREIGN KEY (`pengguna_id`) REFERENCES `pengguna`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`organisasi_id`,`sesi_id`) REFERENCES `sesi_hadir`(`organisasi_id`,`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "cubaan_kod_bil_ck" CHECK("cubaan_kod"."bil" >= 0)
);
--> statement-breakpoint
CREATE TABLE `jangkaan` (
	`sesi_id` text NOT NULL,
	`pengguna_id` text NOT NULL,
	`organisasi_id` text NOT NULL,
	PRIMARY KEY(`sesi_id`, `pengguna_id`),
	FOREIGN KEY (`pengguna_id`) REFERENCES `pengguna`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`organisasi_id`,`sesi_id`) REFERENCES `sesi_hadir`(`organisasi_id`,`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE TABLE `kehadiran` (
	`id` text PRIMARY KEY NOT NULL,
	`organisasi_id` text NOT NULL,
	`sesi_id` text NOT NULL,
	`pengguna_id` text NOT NULL,
	`status` text NOT NULL,
	`pada` integer NOT NULL,
	`dijangka` integer NOT NULL,
	`manual` integer NOT NULL,
	`ditanda_oleh` text,
	FOREIGN KEY (`pengguna_id`) REFERENCES `pengguna`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`ditanda_oleh`) REFERENCES `pengguna`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`organisasi_id`,`sesi_id`) REFERENCES `sesi_hadir`(`organisasi_id`,`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "kehadiran_status_ck" CHECK("kehadiran"."status" IN ('hadir', 'lewat')),
	CONSTRAINT "kehadiran_manual_ck" CHECK("kehadiran"."manual" = ("kehadiran"."ditanda_oleh" IS NOT NULL))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `kehadiran_sesi_pengguna_uq` ON `kehadiran` (`sesi_id`,`pengguna_id`);--> statement-breakpoint
CREATE INDEX `kehadiran_org_pengguna_pada_idx` ON `kehadiran` (`organisasi_id`,`pengguna_id`,`pada`);--> statement-breakpoint
CREATE INDEX `kehadiran_sesi_status_idx` ON `kehadiran` (`sesi_id`,`status`);--> statement-breakpoint
CREATE TABLE `kod_tetingkap` (
	`sesi_id` text NOT NULL,
	`tetingkap` integer NOT NULL,
	`organisasi_id` text NOT NULL,
	`bermula_pada` integer NOT NULL,
	`kod` text NOT NULL,
	`dicipta_pada` integer NOT NULL,
	PRIMARY KEY(`sesi_id`, `tetingkap`),
	FOREIGN KEY (`organisasi_id`,`sesi_id`) REFERENCES `sesi_hadir`(`organisasi_id`,`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "kod_tetingkap_tetingkap_ck" CHECK("kod_tetingkap"."tetingkap" >= 0),
	CONSTRAINT "kod_tetingkap_kod_ck" CHECK("kod_tetingkap"."kod" <> '' AND "kod_tetingkap"."kod" NOT GLOB '*[^0-9]*')
);
--> statement-breakpoint
CREATE TABLE `sesi_hadir` (
	`id` text PRIMARY KEY NOT NULL,
	`organisasi_id` text NOT NULL,
	`tajuk` text NOT NULL,
	`jenis` text NOT NULL,
	`pembuka_id` text NOT NULL,
	`mula` integer NOT NULL,
	`panjang_minit` integer NOT NULL,
	`status` text NOT NULL,
	`tamat` integer,
	`panjang_kod` integer NOT NULL,
	`saat_putaran` integer NOT NULL,
	`grace` integer NOT NULL,
	`had_salah` integer NOT NULL,
	`saat_kunci` integer NOT NULL,
	`lewat_minit` integer NOT NULL,
	FOREIGN KEY (`organisasi_id`) REFERENCES `organisasi`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`pembuka_id`) REFERENCES `pengguna`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "sesi_hadir_panjang_minit_ck" CHECK("sesi_hadir"."panjang_minit" > 0),
	CONSTRAINT "sesi_hadir_status_ck" CHECK("sesi_hadir"."status" IN ('dibuka', 'ditutup')),
	CONSTRAINT "sesi_hadir_tamat_ck" CHECK(("sesi_hadir"."status" = 'dibuka' AND "sesi_hadir"."tamat" IS NULL) OR ("sesi_hadir"."status" = 'ditutup' AND "sesi_hadir"."tamat" IS NOT NULL AND "sesi_hadir"."tamat" >= "sesi_hadir"."mula")),
	CONSTRAINT "sesi_hadir_panjang_kod_ck" CHECK("sesi_hadir"."panjang_kod" > 0),
	CONSTRAINT "sesi_hadir_saat_putaran_ck" CHECK("sesi_hadir"."saat_putaran" > 0),
	CONSTRAINT "sesi_hadir_grace_ck" CHECK("sesi_hadir"."grace" IN (0, 1)),
	CONSTRAINT "sesi_hadir_had_salah_ck" CHECK("sesi_hadir"."had_salah" > 0),
	CONSTRAINT "sesi_hadir_saat_kunci_ck" CHECK("sesi_hadir"."saat_kunci" > 0),
	CONSTRAINT "sesi_hadir_lewat_minit_ck" CHECK("sesi_hadir"."lewat_minit" >= 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sesi_hadir_org_id_uq` ON `sesi_hadir` (`organisasi_id`,`id`);--> statement-breakpoint
CREATE INDEX `sesi_hadir_org_status_mula_idx` ON `sesi_hadir` (`organisasi_id`,`status`,`mula`);--> statement-breakpoint
CREATE INDEX `sesi_hadir_org_mula_idx` ON `sesi_hadir` (`organisasi_id`,`mula`);--> statement-breakpoint
CREATE TABLE `tetapan_hadir` (
	`organisasi_id` text PRIMARY KEY NOT NULL,
	`data` text NOT NULL,
	`dikemas_kini_pada` integer NOT NULL,
	FOREIGN KEY (`organisasi_id`) REFERENCES `organisasi`(`id`) ON UPDATE no action ON DELETE cascade
);
