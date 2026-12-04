CREATE TABLE `student_profiles` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`student_id` integer NOT NULL,
	`join_reason` text,
	`goal` text,
	`prev_experience` text,
	`tag` text,
	`legacy_id` integer,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`student_id`) REFERENCES `students`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `student_profiles_student_idx` ON `student_profiles` (`student_id`);--> statement-breakpoint
CREATE TABLE `student_status_events` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`student_id` integer NOT NULL,
	`status` text NOT NULL,
	`effective_date` text NOT NULL,
	`reason` text,
	`created_by` integer,
	`created_at` text NOT NULL,
	`legacy_id` integer,
	FOREIGN KEY (`student_id`) REFERENCES `students`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `student_status_events_student_idx` ON `student_status_events` (`student_id`);--> statement-breakpoint
CREATE INDEX `student_status_events_status_idx` ON `student_status_events` (`status`);--> statement-breakpoint
ALTER TABLE `students` ADD `current_package_id` integer;--> statement-breakpoint
ALTER TABLE `students` ADD `default_package_id` integer;--> statement-breakpoint
CREATE UNIQUE INDEX `students_legacy_idx` ON `students` (`legacy_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `classes_legacy_idx` ON `classes` (`legacy_id`);