CREATE TABLE `sumber` (
	`id` text PRIMARY KEY NOT NULL,
	`organisasi_id` text NOT NULL,
	`nama_ms` text NOT NULL,
	`nama_en` text NOT NULL,
	`jenis` text NOT NULL,
	`kapasiti` integer,
	`aktif` integer NOT NULL,
	`dicipta_pada` integer NOT NULL,
	`dikemas_kini_pada` integer NOT NULL,
	FOREIGN KEY (`organisasi_id`) REFERENCES `organisasi`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "sumber_kapasiti_ck" CHECK("sumber"."kapasiti" IS NULL OR "sumber"."kapasiti" > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sumber_org_id_uq` ON `sumber` (`organisasi_id`,`id`);--> statement-breakpoint
CREATE INDEX `sumber_org_aktif_idx` ON `sumber` (`organisasi_id`,`aktif`);--> statement-breakpoint
CREATE TABLE `tempahan` (
	`id` text PRIMARY KEY NOT NULL,
	`organisasi_id` text NOT NULL,
	`sumber_id` text NOT NULL,
	`pengguna_id` text NOT NULL,
	`mula` integer NOT NULL,
	`tamat` integer NOT NULL,
	`tajuk` text,
	`catatan` text,
	`status` text NOT NULL,
	`sebab_tolak` text,
	`diputuskan_oleh` text,
	`dicipta_pada` integer NOT NULL,
	`dikemas_kini_pada` integer NOT NULL,
	FOREIGN KEY (`pengguna_id`) REFERENCES `pengguna`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`organisasi_id`,`sumber_id`) REFERENCES `sumber`(`organisasi_id`,`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "tempahan_masa_ck" CHECK("tempahan"."tamat" > "tempahan"."mula"),
	CONSTRAINT "tempahan_status_ck" CHECK("tempahan"."status" IN ('menunggu', 'diluluskan', 'ditolak', 'dibatalkan'))
);
--> statement-breakpoint
CREATE INDEX `tempahan_sumber_mula_idx` ON `tempahan` (`organisasi_id`,`sumber_id`,`mula`);--> statement-breakpoint
CREATE INDEX `tempahan_pengguna_mula_idx` ON `tempahan` (`organisasi_id`,`pengguna_id`,`mula`);--> statement-breakpoint
CREATE INDEX `tempahan_status_mula_idx` ON `tempahan` (`organisasi_id`,`status`,`mula`);--> statement-breakpoint
CREATE TABLE `tetapan_tempah` (
	`organisasi_id` text PRIMARY KEY NOT NULL,
	`data` text NOT NULL,
	`dikemas_kini_pada` integer NOT NULL,
	FOREIGN KEY (`organisasi_id`) REFERENCES `organisasi`(`id`) ON UPDATE no action ON DELETE cascade
);
