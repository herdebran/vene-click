CREATE TABLE `credit_applications` (
	`id` int AUTO_INCREMENT NOT NULL,
	`applicant_user_id` int,
	`submitted_by_user_id` int,
	`applicant_email` varchar(255) NOT NULL,
	`dni` varchar(30) NOT NULL,
	`first_name` varchar(120) NOT NULL,
	`last_name` varchar(120) NOT NULL,
	`phone` varchar(40) NOT NULL,
	`address` varchar(500),
	`rif` varchar(30),
	`credit_line_id` int NOT NULL,
	`product_id` int,
	`product_name_snapshot` varchar(255),
	`product_price_snapshot` decimal(14,2),
	`requested_amount` decimal(14,2) NOT NULL,
	`requested_term` int NOT NULL,
	`currency_snapshot` varchar(10) NOT NULL,
	`annual_rate_snapshot` decimal(8,4) NOT NULL,
	`monthly_rate_snapshot` decimal(8,4) NOT NULL,
	`penalty_daily_snapshot` decimal(8,4) NOT NULL,
	`due_day_snapshot` int NOT NULL,
	`repayment_frequency_snapshot` varchar(20) NOT NULL,
	`first_due_minimum_days_snapshot` int NOT NULL,
	`grace_days_snapshot` int NOT NULL,
	`min_amount_snapshot` decimal(14,2) NOT NULL,
	`max_amount_snapshot` decimal(14,2) NOT NULL,
	`min_term_snapshot` int NOT NULL,
	`max_term_snapshot` int NOT NULL,
	`status` varchar(20) NOT NULL DEFAULT 'pendiente',
	`approved_product_id` int,
	`approved_product_name_snapshot` varchar(255),
	`approved_product_price_snapshot` decimal(14,2),
	`approved_amount` decimal(14,2),
	`approved_term` int,
	`credit_id` int,
	`review_notes` text,
	`reviewed_by` int,
	`reviewed_at` timestamp,
	`notes` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `credit_applications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `credit_applications` ADD CONSTRAINT `credit_applications_applicant_user_id_users_id_fk` FOREIGN KEY (`applicant_user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `credit_applications` ADD CONSTRAINT `credit_applications_submitted_by_user_id_users_id_fk` FOREIGN KEY (`submitted_by_user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `credit_applications` ADD CONSTRAINT `credit_applications_credit_line_id_credit_lines_id_fk` FOREIGN KEY (`credit_line_id`) REFERENCES `credit_lines`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `credit_applications` ADD CONSTRAINT `credit_applications_product_id_credit_line_products_id_fk` FOREIGN KEY (`product_id`) REFERENCES `credit_line_products`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `credit_applications` ADD CONSTRAINT `credit_applications_approved_product_id_credit_line_products_id_fk` FOREIGN KEY (`approved_product_id`) REFERENCES `credit_line_products`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `credit_applications` ADD CONSTRAINT `credit_applications_credit_id_credits_id_fk` FOREIGN KEY (`credit_id`) REFERENCES `credits`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `credit_applications` ADD CONSTRAINT `credit_applications_reviewed_by_users_id_fk` FOREIGN KEY (`reviewed_by`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
INSERT INTO `credit_applications` (
	`applicant_user_id`, `submitted_by_user_id`, `applicant_email`, `dni`, `first_name`, `last_name`, `phone`, `address`, `rif`,
	`credit_line_id`, `product_id`, `product_name_snapshot`, `product_price_snapshot`, `requested_amount`, `requested_term`,
	`currency_snapshot`, `annual_rate_snapshot`, `monthly_rate_snapshot`, `penalty_daily_snapshot`, `due_day_snapshot`,
	`repayment_frequency_snapshot`, `first_due_minimum_days_snapshot`, `grace_days_snapshot`, `min_amount_snapshot`, `max_amount_snapshot`,
	`min_term_snapshot`, `max_term_snapshot`, `status`, `approved_product_id`, `approved_product_name_snapshot`,
	`approved_product_price_snapshot`, `approved_amount`, `approved_term`, `credit_id`, `reviewed_by`, `reviewed_at`, `notes`, `created_at`, `updated_at`
)
SELECT
	COALESCE(linked_user.`id`, email_user.`id`), NULL, LOWER(TRIM(applicant.`email`)), applicant.`dni`, applicant.`first_name`,
	applicant.`last_name`, applicant.`phone`, applicant.`address`, applicant.`rif`, old_credit.`credit_line_id`, old_credit.`product_id`,
	old_credit.`product_name_snapshot`, old_credit.`product_price_snapshot`, old_credit.`requested_amount`, old_credit.`term_months`,
	old_credit.`currency_snapshot`, old_credit.`annual_rate_snapshot`, old_credit.`monthly_rate_snapshot`, old_credit.`penalty_daily_snapshot`,
	old_credit.`due_day_snapshot`, old_credit.`repayment_frequency_snapshot`, old_credit.`first_due_minimum_days_snapshot`,
	old_credit.`grace_days_snapshot`, line.`min_amount`, line.`max_amount`, line.`min_term`, line.`max_term`,
	CASE
		WHEN old_credit.`status` IN ('activo', 'aprobado', 'cancelado') THEN 'aceptada'
		WHEN old_credit.`status` = 'rechazado' THEN 'rechazada'
		ELSE 'pendiente'
	END,
	CASE WHEN old_credit.`status` IN ('activo', 'aprobado', 'cancelado') THEN old_credit.`product_id` ELSE NULL END,
	CASE WHEN old_credit.`status` IN ('activo', 'aprobado', 'cancelado') THEN old_credit.`product_name_snapshot` ELSE NULL END,
	CASE WHEN old_credit.`status` IN ('activo', 'aprobado', 'cancelado') THEN old_credit.`product_price_snapshot` ELSE NULL END,
	old_credit.`approved_amount`,
	CASE WHEN old_credit.`status` IN ('activo', 'aprobado', 'cancelado') THEN old_credit.`term_months` ELSE NULL END,
	CASE WHEN old_credit.`status` IN ('activo', 'aprobado', 'cancelado') THEN old_credit.`id` ELSE NULL END,
	old_credit.`reviewed_by`,
	CASE WHEN old_credit.`status` IN ('activo', 'aprobado', 'cancelado', 'rechazado') THEN old_credit.`updated_at` ELSE NULL END,
	old_credit.`notes`, old_credit.`created_at`, old_credit.`updated_at`
FROM `credits` old_credit
JOIN `clients` applicant ON applicant.`id` = old_credit.`client_id`
JOIN `credit_lines` line ON line.`id` = old_credit.`credit_line_id`
LEFT JOIN `users` linked_user ON linked_user.`id` = applicant.`user_id` AND linked_user.`role` = 'cliente'
LEFT JOIN `users` email_user ON email_user.`email` = applicant.`email` AND email_user.`role` = 'cliente'
WHERE old_credit.`status` IN ('pendiente', 'aprobado', 'activo', 'rechazado', 'cancelado');
--> statement-breakpoint
DELETE FROM `credits`
WHERE `status` IN ('pendiente', 'rechazado')
	AND NOT EXISTS (SELECT 1 FROM `installments` WHERE `installments`.`credit_id` = `credits`.`id`)
	AND NOT EXISTS (SELECT 1 FROM `payments` WHERE `payments`.`credit_id` = `credits`.`id`);