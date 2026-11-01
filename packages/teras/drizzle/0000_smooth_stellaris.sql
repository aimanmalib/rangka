CREATE TABLE `ahli` (
	`organisasi_id` text NOT NULL,
	`pengguna_id` text NOT NULL,
	`peranan` text NOT NULL,
	`dicipta_pada` integer NOT NULL,
	PRIMARY KEY(`organisasi_id`, `pengguna_id`),
	FOREIGN KEY (`organisasi_id`) REFERENCES `organisasi`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`pengguna_id`) REFERENCES `pengguna`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `akaun` (
	`id` text PRIMARY KEY NOT NULL,
	`account_id` text NOT NULL,
	`provider_id` text NOT NULL,
	`user_id` text NOT NULL,
	`access_token` text,
	`refresh_token` text,
	`id_token` text,
	`access_token_expires_at` integer,
	`refresh_token_expires_at` integer,
	`scope` text,
	`password` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `pengguna`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `audit` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`organisasi_id` text NOT NULL,
	`aktor_id` text,
	`tindakan` text NOT NULL,
	`sasaran` text NOT NULL,
	`butiran` text,
	`pada` integer NOT NULL,
	FOREIGN KEY (`organisasi_id`) REFERENCES `organisasi`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `audit_org_pada_idx` ON `audit` (`organisasi_id`,`pada`);--> statement-breakpoint
CREATE TABLE `organisasi` (
	`id` text PRIMARY KEY NOT NULL,
	`slug` text NOT NULL,
	`nama` text NOT NULL,
	`dicipta_pada` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `organisasi_slug_unique` ON `organisasi` (`slug`);--> statement-breakpoint
CREATE TABLE `pengesahan` (
	`id` text PRIMARY KEY NOT NULL,
	`identifier` text NOT NULL,
	`value` text NOT NULL,
	`expires_at` integer NOT NULL,
	`created_at` integer,
	`updated_at` integer
);
--> statement-breakpoint
CREATE TABLE `pengguna` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`email` text NOT NULL,
	`email_verified` integer NOT NULL,
	`image` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `pengguna_email_unique` ON `pengguna` (`email`);--> statement-breakpoint
CREATE TABLE `sesi` (
	`id` text PRIMARY KEY NOT NULL,
	`expires_at` integer NOT NULL,
	`token` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`ip_address` text,
	`user_agent` text,
	`user_id` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `pengguna`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sesi_token_unique` ON `sesi` (`token`);--> statement-breakpoint
CREATE TABLE `tetapan` (
	`organisasi_id` text PRIMARY KEY NOT NULL,
	`data` text NOT NULL,
	`dikemas_kini_pada` integer NOT NULL,
	FOREIGN KEY (`organisasi_id`) REFERENCES `organisasi`(`id`) ON UPDATE no action ON DELETE cascade
);
