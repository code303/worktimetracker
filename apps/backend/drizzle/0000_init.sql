CREATE TABLE `absences` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`server_rev` integer NOT NULL,
	`date` text NOT NULL,
	`type` text NOT NULL,
	`half_day` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `absences_server_rev` ON `absences` (`server_rev`);--> statement-breakpoint
CREATE INDEX `absences_date` ON `absences` (`date`);--> statement-breakpoint
CREATE TABLE `entries` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`server_rev` integer NOT NULL,
	`start` text NOT NULL,
	`end` text,
	`category` text NOT NULL,
	`title` text NOT NULL,
	`jira_id` text
);
--> statement-breakpoint
CREATE INDEX `entries_server_rev` ON `entries` (`server_rev`);--> statement-breakpoint
CREATE INDEX `entries_start` ON `entries` (`start`);--> statement-breakpoint
CREATE TABLE `sessions` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`user_id` integer NOT NULL,
	`kind` text NOT NULL,
	`created_at` text NOT NULL,
	`last_used_at` text NOT NULL,
	`expires_at` text,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`id` integer PRIMARY KEY NOT NULL,
	`balance_start_date` text NOT NULL,
	`balance_start_minutes` integer NOT NULL,
	`reminder_after_minutes` integer NOT NULL,
	`reminder_at_time` text NOT NULL,
	`updated_at` text NOT NULL,
	`server_rev` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `sync_state` (
	`id` integer PRIMARY KEY NOT NULL,
	`rev` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `target_hours` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`server_rev` integer NOT NULL,
	`valid_from` text NOT NULL,
	`weekly_target_minutes` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `target_hours_server_rev` ON `target_hours` (`server_rev`);--> statement-breakpoint
CREATE TABLE `users` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`username` text NOT NULL,
	`password_hash` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_username_unique` ON `users` (`username`);