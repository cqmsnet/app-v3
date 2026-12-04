ALTER TABLE `modules` ADD `legacy_id` integer;--> statement-breakpoint
CREATE UNIQUE INDEX `modules_legacy_idx` ON `modules` (`legacy_id`);