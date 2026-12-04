CREATE TABLE `broadcasts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`uuid` text NOT NULL,
	`title` text NOT NULL,
	`template_key` text NOT NULL,
	`locale` text NOT NULL,
	`body` text NOT NULL,
	`audience` text NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`recipient_count` integer DEFAULT 0 NOT NULL,
	`sent_count` integer DEFAULT 0 NOT NULL,
	`failed_count` integer DEFAULT 0 NOT NULL,
	`created_by` integer,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `broadcasts_uuid_idx` ON `broadcasts` (`uuid`);--> statement-breakpoint
CREATE INDEX `broadcasts_status_idx` ON `broadcasts` (`status`);--> statement-breakpoint
CREATE TABLE `message_consents` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`phone` text NOT NULL,
	`opt_out_broadcast` integer DEFAULT false NOT NULL,
	`note` text,
	`updated_at` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `message_consents_phone_idx` ON `message_consents` (`phone`);--> statement-breakpoint
ALTER TABLE `notification_templates` ADD `variables` text;--> statement-breakpoint
ALTER TABLE `notifications` ADD `idempotency_key` text;--> statement-breakpoint
ALTER TABLE `notifications` ADD `ref_type` text;--> statement-breakpoint
ALTER TABLE `notifications` ADD `ref_id` text;--> statement-breakpoint
ALTER TABLE `notifications` ADD `provider_message_id` text;--> statement-breakpoint
ALTER TABLE `notifications` ADD `provider_response` text;--> statement-breakpoint
ALTER TABLE `notifications` ADD `next_attempt_at` text;--> statement-breakpoint
CREATE UNIQUE INDEX `notifications_idempotency_idx` ON `notifications` (`idempotency_key`);--> statement-breakpoint
INSERT OR IGNORE INTO notification_templates (key, channel, locale, body, variables, status, created_at, updated_at) VALUES
('invoice.issued','whatsapp','ms','Assalamualaikum {{name}}. Invois {{period}} sebanyak RM{{amount}} telah dikeluarkan. Rujukan: {{reference}}','["name","period","amount","reference"]','active',datetime('now'),datetime('now')),
('invoice.issued','whatsapp','en','Hello {{name}}. Your invoice for {{period}} is RM{{amount}}. Reference: {{reference}}','["name","period","amount","reference"]','active',datetime('now'),datetime('now')),
('payment.received','whatsapp','ms','Terima kasih {{name}}. Bayaran RM{{amount}} untuk {{period}} telah diterima. Resit: {{receipt}}','["name","amount","period","receipt"]','active',datetime('now'),datetime('now')),
('payment.received','whatsapp','en','Thank you {{name}}. Payment of RM{{amount}} for {{period}} has been received. Receipt: {{receipt}}','["name","amount","period","receipt"]','active',datetime('now'),datetime('now')),
('lesson.scored','whatsapp','ms','{{name}}, skor pelajaran {{date}} telah direkodkan. Gred: {{grade}}. Modul: {{module}}','["name","date","grade","module"]','active',datetime('now'),datetime('now')),
('lesson.scored','whatsapp','en','{{name}}, your lesson score for {{date}} is recorded. Grade: {{grade}}. Module: {{module}}','["name","date","grade","module"]','active',datetime('now'),datetime('now')),
('lesson.cancelled','whatsapp','ms','{{name}}, kelas pada {{date}} telah dibatalkan. Sebab: {{reason}}','["name","date","reason"]','active',datetime('now'),datetime('now')),
('lesson.cancelled','whatsapp','en','{{name}}, the class on {{date}} has been cancelled. Reason: {{reason}}','["name","date","reason"]','active',datetime('now'),datetime('now')),
('lesson.rescheduled','whatsapp','ms','{{name}}, kelas pada {{date}} telah dijadual semula ke {{newDate}} {{newTime}}','["name","date","newDate","newTime"]','active',datetime('now'),datetime('now')),
('lesson.rescheduled','whatsapp','en','{{name}}, the class on {{date}} has been rescheduled to {{newDate}} {{newTime}}','["name","date","newDate","newTime"]','active',datetime('now'),datetime('now')),
('credit.granted','whatsapp','ms','{{name}}, {{credit}} kredit telah ditambah untuk {{period}}.','["name","credit","period"]','active',datetime('now'),datetime('now')),
('credit.granted','whatsapp','en','{{name}}, {{credit}} credits were added for {{period}}.','["name","credit","period"]','active',datetime('now'),datetime('now')),
('payout.paid','whatsapp','ms','{{name}}, payout {{period}} sebanyak RM{{amount}} telah dibayar. Rujukan: {{reference}}','["name","period","amount","reference"]','active',datetime('now'),datetime('now')),
('payout.paid','whatsapp','en','{{name}}, your {{period}} payout of RM{{amount}} has been paid. Reference: {{reference}}','["name","period","amount","reference"]','active',datetime('now'),datetime('now')),
('broadcast.announcement','whatsapp','ms','{{message}}','["message"]','active',datetime('now'),datetime('now')),
('broadcast.announcement','whatsapp','en','{{message}}','["message"]','active',datetime('now'),datetime('now'));
