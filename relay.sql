CREATE TABLE `coach_inbox` (
	`tag` text PRIMARY KEY NOT NULL,
	`guest` text NOT NULL,
	`until` integer NOT NULL,
	`issued` integer NOT NULL,
	`ticket` text NOT NULL,
	`stage` text NOT NULL,
	`packet` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `coach_guest` ON `coach_inbox` (`guest`);--> statement-breakpoint
CREATE INDEX `coach_expiry` ON `coach_inbox` (`until`);