CREATE INDEX `invoices_issued_idx` ON `invoices` (`issued_at`,`id`);--> statement-breakpoint
CREATE INDEX `invoices_month_issued_idx` ON `invoices` (`period_month`,`issued_at`,`id`);--> statement-breakpoint
CREATE INDEX `payments_invoice_status_idx` ON `payments` (`invoice_id`,`status`);