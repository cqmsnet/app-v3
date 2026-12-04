ALTER TABLE `lesson_corrections` ADD `uuid` text NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `lesson_corrections_uuid_idx` ON `lesson_corrections` (`uuid`);