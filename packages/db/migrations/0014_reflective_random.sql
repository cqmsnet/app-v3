ALTER TABLE `audit_log` ADD `data` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `audit_log` ADD `deleted_at` text;--> statement-breakpoint
ALTER TABLE `auth_sessions` ADD `data` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `auth_sessions` ADD `deleted_at` text;--> statement-breakpoint
ALTER TABLE `broadcasts` ADD `data` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `broadcasts` ADD `deleted_at` text;--> statement-breakpoint
ALTER TABLE `chapter_checklists` ADD `data` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `chapter_checklists` ADD `deleted_at` text;--> statement-breakpoint
ALTER TABLE `class_cancellations` ADD `data` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `class_cancellations` ADD `deleted_at` text;--> statement-breakpoint
ALTER TABLE `class_schedules` ADD `data` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `class_schedules` ADD `deleted_at` text;--> statement-breakpoint
ALTER TABLE `classes` ADD `data` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `classes` ADD `deleted_at` text;--> statement-breakpoint
ALTER TABLE `credit_ledger` ADD `data` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `credit_ledger` ADD `deleted_at` text;--> statement-breakpoint
ALTER TABLE `files` ADD `data` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `idempotency_keys` ADD `data` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `idempotency_keys` ADD `deleted_at` text;--> statement-breakpoint
ALTER TABLE `invoice_lines` ADD `data` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `invoice_lines` ADD `deleted_at` text;--> statement-breakpoint
ALTER TABLE `invoices` ADD `data` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `invoices` ADD `deleted_at` text;--> statement-breakpoint
ALTER TABLE `lesson_corrections` ADD `data` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `lesson_corrections` ADD `deleted_at` text;--> statement-breakpoint
ALTER TABLE `lessons` ADD `data` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `lessons` ADD `deleted_at` text;--> statement-breakpoint
ALTER TABLE `message_consents` ADD `data` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `message_consents` ADD `deleted_at` text;--> statement-breakpoint
ALTER TABLE `modules` ADD `data` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `modules` ADD `deleted_at` text;--> statement-breakpoint
ALTER TABLE `notification_templates` ADD `data` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `notification_templates` ADD `deleted_at` text;--> statement-breakpoint
ALTER TABLE `notifications` ADD `data` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `notifications` ADD `deleted_at` text;--> statement-breakpoint
ALTER TABLE `packages` ADD `data` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `packages` ADD `deleted_at` text;--> statement-breakpoint
ALTER TABLE `payments` ADD `data` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `payments` ADD `deleted_at` text;--> statement-breakpoint
ALTER TABLE `payout_items` ADD `data` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `payout_items` ADD `deleted_at` text;--> statement-breakpoint
ALTER TABLE `payout_proofs` ADD `data` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `payout_proofs` ADD `deleted_at` text;--> statement-breakpoint
ALTER TABLE `payouts` ADD `data` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `payouts` ADD `deleted_at` text;--> statement-breakpoint
ALTER TABLE `permissions` ADD `data` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `permissions` ADD `deleted_at` text;--> statement-breakpoint
ALTER TABLE `receipts` ADD `data` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `receipts` ADD `deleted_at` text;--> statement-breakpoint
ALTER TABLE `role_permissions` ADD `data` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `role_permissions` ADD `deleted_at` text;--> statement-breakpoint
ALTER TABLE `roles` ADD `data` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `roles` ADD `deleted_at` text;--> statement-breakpoint
ALTER TABLE `settings` ADD `data` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `settings` ADD `deleted_at` text;--> statement-breakpoint
ALTER TABLE `student_packages` ADD `data` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `student_packages` ADD `deleted_at` text;--> statement-breakpoint
ALTER TABLE `student_profiles` ADD `data` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `student_profiles` ADD `deleted_at` text;--> statement-breakpoint
ALTER TABLE `student_status_events` ADD `data` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `student_status_events` ADD `deleted_at` text;--> statement-breakpoint
ALTER TABLE `students` ADD `data` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `students` ADD `deleted_at` text;--> statement-breakpoint
ALTER TABLE `teacher_profiles` ADD `data` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `teacher_profiles` ADD `deleted_at` text;--> statement-breakpoint
ALTER TABLE `teacher_slots` ADD `data` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `teacher_slots` ADD `deleted_at` text;--> statement-breakpoint
ALTER TABLE `teacher_terms` ADD `data` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `teacher_terms` ADD `deleted_at` text;--> statement-breakpoint
ALTER TABLE `teachers` ADD `data` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `teachers` ADD `deleted_at` text;--> statement-breakpoint
ALTER TABLE `ticket_messages` ADD `data` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `ticket_messages` ADD `deleted_at` text;--> statement-breakpoint
ALTER TABLE `tickets` ADD `data` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `tickets` ADD `deleted_at` text;--> statement-breakpoint
ALTER TABLE `user_invites` ADD `data` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `user_invites` ADD `deleted_at` text;--> statement-breakpoint
ALTER TABLE `user_permissions` ADD `data` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `user_permissions` ADD `deleted_at` text;--> statement-breakpoint
ALTER TABLE `user_profiles` ADD `data` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `user_profiles` ADD `deleted_at` text;--> statement-breakpoint
ALTER TABLE `user_roles` ADD `data` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `user_roles` ADD `deleted_at` text;--> statement-breakpoint
ALTER TABLE `users` ADD `data` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `deleted_at` text;