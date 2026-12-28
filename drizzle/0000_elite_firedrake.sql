CREATE TABLE `clients` (
	`id` int AUTO_INCREMENT NOT NULL,
	`dni` varchar(30) NOT NULL,
	`first_name` varchar(120) NOT NULL,
	`last_name` varchar(120) NOT NULL,
	`email` varchar(255) NOT NULL,
	`phone` varchar(40) NOT NULL,
	`address` varchar(500),
	`rif` varchar(30),
	`user_id` int,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `clients_id` PRIMARY KEY(`id`),
	CONSTRAINT `clients_dni_unique` UNIQUE(`dni`)
);
--> statement-breakpoint
CREATE TABLE `credit_lines` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(120) NOT NULL,
	`description` text,
	`currency` varchar(10) NOT NULL DEFAULT 'USD',
	`annual_rate` decimal(8,4) NOT NULL DEFAULT '24.0000',
	`monthly_rate` decimal(8,4) NOT NULL DEFAULT '2.0000',
	`penalty_daily_rate` decimal(8,4) NOT NULL DEFAULT '0.1500',
	`due_day` int NOT NULL DEFAULT 5,
	`grace_days` int NOT NULL DEFAULT 3,
	`min_amount` decimal(14,2) NOT NULL DEFAULT '100.00',
	`max_amount` decimal(14,2) NOT NULL DEFAULT '10000.00',
	`min_term` int NOT NULL DEFAULT 3,
	`max_term` int NOT NULL DEFAULT 36,
	`is_active` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `credit_lines_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `credits` (
	`id` int AUTO_INCREMENT NOT NULL,
	`client_id` int NOT NULL,
	`credit_line_id` int NOT NULL,
	`requested_amount` decimal(14,2) NOT NULL,
	`approved_amount` decimal(14,2),
	`term_months` int NOT NULL,
	`status` varchar(20) NOT NULL DEFAULT 'pendiente',
	`currency_snapshot` varchar(10) NOT NULL DEFAULT 'USD',
	`annual_rate_snapshot` decimal(8,4) NOT NULL DEFAULT '24.0000',
	`penalty_daily_snapshot` decimal(8,4) NOT NULL DEFAULT '0.1500',
	`due_day_snapshot` int NOT NULL DEFAULT 5,
	`start_date` timestamp,
	`notes` text,
	`reviewed_by` int,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `credits_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `installments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`credit_id` int NOT NULL,
	`number` int NOT NULL,
	`due_date` timestamp NOT NULL,
	`principal` decimal(14,2) NOT NULL,
	`interest` decimal(14,2) NOT NULL,
	`total` decimal(14,2) NOT NULL,
	`penalty` decimal(14,2) NOT NULL DEFAULT '0.00',
	`paid_amount` decimal(14,2) NOT NULL DEFAULT '0.00',
	`status` varchar(20) NOT NULL DEFAULT 'pendiente',
	`paid_date` timestamp,
	CONSTRAINT `installments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `payments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`installment_id` int NOT NULL,
	`credit_id` int NOT NULL,
	`amount` decimal(14,2) NOT NULL,
	`method` varchar(30) NOT NULL DEFAULT 'transferencia',
	`notes` text,
	`created_by` int,
	`paid_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `payments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` int AUTO_INCREMENT NOT NULL,
	`email` varchar(255) NOT NULL,
	`password_hash` varchar(512) NOT NULL,
	`full_name` varchar(255) NOT NULL,
	`role` varchar(20) NOT NULL DEFAULT 'cliente',
	`dni` varchar(30),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `users_id` PRIMARY KEY(`id`),
	CONSTRAINT `users_email_unique` UNIQUE(`email`)
);
--> statement-breakpoint
ALTER TABLE `clients` ADD CONSTRAINT `clients_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `credits` ADD CONSTRAINT `credits_client_id_clients_id_fk` FOREIGN KEY (`client_id`) REFERENCES `clients`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `credits` ADD CONSTRAINT `credits_credit_line_id_credit_lines_id_fk` FOREIGN KEY (`credit_line_id`) REFERENCES `credit_lines`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `credits` ADD CONSTRAINT `credits_reviewed_by_users_id_fk` FOREIGN KEY (`reviewed_by`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `installments` ADD CONSTRAINT `installments_credit_id_credits_id_fk` FOREIGN KEY (`credit_id`) REFERENCES `credits`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `payments` ADD CONSTRAINT `payments_installment_id_installments_id_fk` FOREIGN KEY (`installment_id`) REFERENCES `installments`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `payments` ADD CONSTRAINT `payments_credit_id_credits_id_fk` FOREIGN KEY (`credit_id`) REFERENCES `credits`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `payments` ADD CONSTRAINT `payments_created_by_users_id_fk` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;