CREATE TABLE `demo_had` (
	`kunci` text NOT NULL,
	`tetingkap` integer NOT NULL,
	`bil` integer NOT NULL,
	PRIMARY KEY(`kunci`, `tetingkap`)
);
--> statement-breakpoint
CREATE TABLE `demo_organisasi` (
	`organisasi_id` text PRIMARY KEY NOT NULL,
	`aplikasi` text NOT NULL,
	`dicipta_pada` integer NOT NULL,
	`tamat_pada` integer NOT NULL,
	FOREIGN KEY (`organisasi_id`) REFERENCES `organisasi`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `demo_organisasi_tamat_idx` ON `demo_organisasi` (`tamat_pada`);--> statement-breakpoint
CREATE TABLE `demo_pengguna` (
	`pengguna_id` text PRIMARY KEY NOT NULL,
	`organisasi_id` text NOT NULL,
	`peranan` text NOT NULL,
	FOREIGN KEY (`pengguna_id`) REFERENCES `pengguna`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`organisasi_id`) REFERENCES `organisasi`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `demo_templat` (
	`aplikasi` text PRIMARY KEY NOT NULL,
	`organisasi_id` text NOT NULL,
	`disemai_pada` integer NOT NULL,
	FOREIGN KEY (`organisasi_id`) REFERENCES `organisasi`(`id`) ON UPDATE no action ON DELETE restrict
);
