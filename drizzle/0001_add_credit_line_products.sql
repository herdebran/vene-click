CREATE TABLE `credit_line_products` (
	`id` int AUTO_INCREMENT NOT NULL,
	`credit_line_id` int NOT NULL,
	`name` varchar(255) NOT NULL,
	`description` text,
	`price` decimal(14,2) NOT NULL,
	`is_active` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `credit_line_products_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `credit_lines` ADD `product_type` varchar(20) DEFAULT 'cash' NOT NULL;--> statement-breakpoint
ALTER TABLE `credits` ADD `product_id` int;--> statement-breakpoint
ALTER TABLE `credits` ADD `product_name_snapshot` varchar(255);--> statement-breakpoint
ALTER TABLE `credits` ADD `product_price_snapshot` decimal(14,2);--> statement-breakpoint
ALTER TABLE `credit_line_products` ADD CONSTRAINT `credit_line_products_credit_line_id_credit_lines_id_fk` FOREIGN KEY (`credit_line_id`) REFERENCES `credit_lines`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `credits` ADD CONSTRAINT `credits_product_id_credit_line_products_id_fk` FOREIGN KEY (`product_id`) REFERENCES `credit_line_products`(`id`) ON DELETE no action ON UPDATE no action;