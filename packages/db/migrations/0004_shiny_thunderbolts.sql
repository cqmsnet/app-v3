DROP INDEX `users_phone_idx`;--> statement-breakpoint
CREATE INDEX `users_phone_idx` ON `users` (`phone`);