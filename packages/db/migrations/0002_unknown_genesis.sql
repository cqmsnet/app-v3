CREATE TABLE `class_schedules` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`uuid` text NOT NULL,
	`class_id` integer NOT NULL,
	`teacher_id` integer NOT NULL,
	`student_id` integer NOT NULL,
	`day` text NOT NULL,
	`start_time` text NOT NULL,
	`end_time` text NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`class_id`) REFERENCES `classes`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`teacher_id`) REFERENCES `teachers`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`student_id`) REFERENCES `students`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `class_schedules_uuid_idx` ON `class_schedules` (`uuid`);--> statement-breakpoint
CREATE UNIQUE INDEX `class_schedules_teacher_slot_idx` ON `class_schedules` (`teacher_id`,`day`,`start_time`);--> statement-breakpoint
CREATE UNIQUE INDEX `class_schedules_student_slot_idx` ON `class_schedules` (`student_id`,`day`,`start_time`);--> statement-breakpoint
CREATE INDEX `class_schedules_class_idx` ON `class_schedules` (`class_id`);--> statement-breakpoint
CREATE TABLE `teacher_profiles` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`teacher_id` integer NOT NULL,
	`bank_no` text,
	`bank_name` text,
	`teacher_image_file_id` integer,
	`teacher_grade` text,
	`teacher_education` text,
	`teacher_description` text,
	`legacy_id` integer,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`teacher_id`) REFERENCES `teachers`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`teacher_image_file_id`) REFERENCES `files`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `teacher_profiles_teacher_idx` ON `teacher_profiles` (`teacher_id`);--> statement-breakpoint
CREATE TABLE `user_invites` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` integer NOT NULL,
	`token_hash` text NOT NULL,
	`expires_at` text NOT NULL,
	`used_at` text,
	`created_by` integer,
	`created_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `user_invites_token_idx` ON `user_invites` (`token_hash`);--> statement-breakpoint
CREATE INDEX `user_invites_user_idx` ON `user_invites` (`user_id`);--> statement-breakpoint
CREATE TABLE `user_profiles` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` integer NOT NULL,
	`occupation` text,
	`address` text,
	`state` text,
	`country` text,
	`profile_file_id` integer,
	`dob` text,
	`gender` text,
	`marital_status` text,
	`email_verification` text,
	`phone_verification` text,
	`legacy_id` integer,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`profile_file_id`) REFERENCES `files`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `user_profiles_user_idx` ON `user_profiles` (`user_id`);--> statement-breakpoint
DROP INDEX `teacher_slots_lookup_idx`;--> statement-breakpoint
ALTER TABLE `teacher_slots` ADD `status` text DEFAULT 'available' NOT NULL;--> statement-breakpoint
CREATE INDEX `teacher_slots_lookup_idx` ON `teacher_slots` (`day`,`start_time`,`status`);--> statement-breakpoint
ALTER TABLE `teachers` ADD `legacy_pay_grade` text;