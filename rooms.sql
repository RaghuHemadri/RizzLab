CREATE TABLE `matches` (
	`code` text PRIMARY KEY NOT NULL,
	`mode` text NOT NULL,
	`rating` integer NOT NULL,
	`opened` integer NOT NULL,
	`deadline` integer NOT NULL,
	`version` integer NOT NULL,
	`state` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `available` ON `matches` (`mode`,`opened`,`rating`);--> statement-breakpoint
CREATE INDEX `expires` ON `matches` (`deadline`);--> statement-breakpoint
CREATE TABLE `players` (
	`player` text PRIMARY KEY NOT NULL,
	`points` integer NOT NULL,
	`games` integer NOT NULL
);
