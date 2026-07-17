CREATE TABLE `order_files` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`order_id` integer NOT NULL,
	`object_key` text NOT NULL,
	`original_name` text NOT NULL,
	`content_type` text NOT NULL,
	`size_bytes` integer NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `order_files_object_key_unique` ON `order_files` (`object_key`);--> statement-breakpoint
CREATE INDEX `order_files_order_idx` ON `order_files` (`order_id`);--> statement-breakpoint
CREATE TABLE `orders` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`order_no` text NOT NULL,
	`public_token` text NOT NULL,
	`status` text DEFAULT 'PENDING' NOT NULL,
	`project_type` text NOT NULL,
	`amount_cents` integer NOT NULL,
	`payment_slot` integer,
	`customer_name` text NOT NULL,
	`mobile` text NOT NULL,
	`wechat` text,
	`idea` text NOT NULL,
	`features` text,
	`reference_sites` text,
	`deadline` text,
	`trade_no` text,
	`job_stage` text DEFAULT 'AWAITING_PAYMENT' NOT NULL,
	`worker_id` text,
	`lease_hash` text,
	`lease_until` text,
	`attempts` integer DEFAULT 0 NOT NULL,
	`failure_reason` text,
	`preview_key` text,
	`proposal_json` text,
	`decision` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`expires_at` text NOT NULL,
	`paid_at` text,
	`delivered_at` text,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `orders_order_no_unique` ON `orders` (`order_no`);--> statement-breakpoint
CREATE UNIQUE INDEX `orders_public_token_unique` ON `orders` (`public_token`);--> statement-breakpoint
CREATE UNIQUE INDEX `orders_payment_slot_unique` ON `orders` (`payment_slot`);--> statement-breakpoint
CREATE INDEX `orders_status_created_idx` ON `orders` (`status`,`created_at`);--> statement-breakpoint
CREATE INDEX `orders_job_stage_created_idx` ON `orders` (`job_stage`,`created_at`);