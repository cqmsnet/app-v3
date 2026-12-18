CREATE TABLE `teacher_score_links` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`teacher_id` integer NOT NULL,
	`token_hash` text NOT NULL,
	`expires_at` text NOT NULL,
	`revoked_at` text,
	`last_used_at` text,
	`created_by` integer,
	`created_at` text NOT NULL,
	`data` text DEFAULT '{}' NOT NULL,
	`deleted_at` text,
	FOREIGN KEY (`teacher_id`) REFERENCES `teachers`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `teacher_score_links_token_idx` ON `teacher_score_links` (`token_hash`);--> statement-breakpoint
CREATE INDEX `teacher_score_links_teacher_idx` ON `teacher_score_links` (`teacher_id`);