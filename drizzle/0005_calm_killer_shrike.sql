CREATE TABLE `account_movements` (
	`id` int AUTO_INCREMENT NOT NULL,
	`account_id` int NOT NULL,
	`category_id` int,
	`direction` varchar(10) NOT NULL,
	`amount` decimal(14,2) NOT NULL,
	`occurred_at` timestamp NOT NULL,
	`comment` text,
	`source` varchar(20) NOT NULL DEFAULT 'manual',
	`credit_id` int,
	`payment_batch_id` varchar(36),
	`created_by` int NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `account_movements_id` PRIMARY KEY(`id`),
	CONSTRAINT `account_movements_credit_id_unique` UNIQUE(`credit_id`),
	CONSTRAINT `account_movements_payment_batch_id_unique` UNIQUE(`payment_batch_id`)
);
--> statement-breakpoint
CREATE TABLE `money_accounts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(120) NOT NULL,
	`description` text,
	`currency` varchar(10) NOT NULL,
	`is_active` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `money_accounts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `movement_categories` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(120) NOT NULL,
	CONSTRAINT `movement_categories_id` PRIMARY KEY(`id`),
	CONSTRAINT `movement_categories_name_unique` UNIQUE(`name`)
);
--> statement-breakpoint
ALTER TABLE `account_movements` ADD CONSTRAINT `account_movements_account_id_money_accounts_id_fk` FOREIGN KEY (`account_id`) REFERENCES `money_accounts`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `account_movements` ADD CONSTRAINT `account_movements_category_id_movement_categories_id_fk` FOREIGN KEY (`category_id`) REFERENCES `movement_categories`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `account_movements` ADD CONSTRAINT `account_movements_credit_id_credits_id_fk` FOREIGN KEY (`credit_id`) REFERENCES `credits`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `account_movements` ADD CONSTRAINT `account_movements_created_by_users_id_fk` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;