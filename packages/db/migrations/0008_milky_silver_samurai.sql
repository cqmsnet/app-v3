ALTER TABLE `classes` ADD `remarks` text;--> statement-breakpoint
ALTER TABLE `classes` ADD `transferred_from_teacher_id` integer REFERENCES teachers(id);--> statement-breakpoint
ALTER TABLE `classes` ADD `transferred_to_teacher_id` integer REFERENCES teachers(id);