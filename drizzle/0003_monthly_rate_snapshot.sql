ALTER TABLE `credits` ADD `monthly_rate_snapshot` decimal(8,4) DEFAULT '2.0000' NOT NULL;--> statement-breakpoint
UPDATE `credits` c
JOIN `credit_lines` cl ON cl.`id` = c.`credit_line_id`
SET c.`monthly_rate_snapshot` = cl.`monthly_rate`;