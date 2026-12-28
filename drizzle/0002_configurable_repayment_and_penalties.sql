ALTER TABLE `credit_lines` MODIFY COLUMN `due_day` int NOT NULL DEFAULT 10;--> statement-breakpoint
ALTER TABLE `credit_lines` ADD `repayment_frequency` varchar(20) DEFAULT 'monthly' NOT NULL;--> statement-breakpoint
ALTER TABLE `credit_lines` ADD `first_due_minimum_days` int DEFAULT 40 NOT NULL;--> statement-breakpoint
ALTER TABLE `credits` ADD `repayment_frequency_snapshot` varchar(20) DEFAULT 'monthly' NOT NULL;--> statement-breakpoint
ALTER TABLE `credits` ADD `first_due_minimum_days_snapshot` int DEFAULT 40 NOT NULL;--> statement-breakpoint
ALTER TABLE `credits` ADD `grace_days_snapshot` int DEFAULT 3 NOT NULL;--> statement-breakpoint
ALTER TABLE `installments` ADD `base_paid_amount` decimal(14,2) DEFAULT '0.00' NOT NULL;--> statement-breakpoint
ALTER TABLE `installments` ADD `penalty_paid_amount` decimal(14,2) DEFAULT '0.00' NOT NULL;--> statement-breakpoint
ALTER TABLE `installments` ADD `penalty_forgiven_amount` decimal(14,2) DEFAULT '0.00' NOT NULL;--> statement-breakpoint
ALTER TABLE `payments` ADD `payment_batch_id` varchar(36);--> statement-breakpoint
ALTER TABLE `payments` ADD `installment_applied` decimal(14,2) DEFAULT '0.00' NOT NULL;--> statement-breakpoint
ALTER TABLE `payments` ADD `penalty_applied` decimal(14,2) DEFAULT '0.00' NOT NULL;--> statement-breakpoint
ALTER TABLE `payments` ADD `penalty_forgiven` decimal(14,2) DEFAULT '0.00' NOT NULL;
--> statement-breakpoint
UPDATE `credits` c
JOIN `credit_lines` cl ON cl.`id` = c.`credit_line_id`
SET c.`repayment_frequency_snapshot` = cl.`repayment_frequency`,
		c.`first_due_minimum_days_snapshot` = cl.`first_due_minimum_days`,
		c.`grace_days_snapshot` = cl.`grace_days`;
--> statement-breakpoint
UPDATE `payments` p
JOIN (
	SELECT current_payment.`id`,
				 LEAST(current_payment.`amount`, GREATEST(installment.`total` - COALESCE(SUM(previous_payment.`amount`), 0), 0)) AS `base_amount`
	FROM `payments` current_payment
	JOIN `installments` installment ON installment.`id` = current_payment.`installment_id`
	LEFT JOIN `payments` previous_payment
		ON previous_payment.`installment_id` = current_payment.`installment_id`
	 AND previous_payment.`id` < current_payment.`id`
	GROUP BY current_payment.`id`, current_payment.`amount`, installment.`total`
) allocation ON allocation.`id` = p.`id`
SET p.`installment_applied` = allocation.`base_amount`,
		p.`penalty_applied` = GREATEST(p.`amount` - allocation.`base_amount`, 0);
--> statement-breakpoint
UPDATE `installments` i
LEFT JOIN (
	SELECT `installment_id`, SUM(`installment_applied`) AS `base_paid`, SUM(`penalty_applied`) AS `penalty_paid`
	FROM `payments`
	GROUP BY `installment_id`
) payment_totals ON payment_totals.`installment_id` = i.`id`
SET i.`base_paid_amount` = COALESCE(payment_totals.`base_paid`, LEAST(i.`paid_amount`, i.`total`)),
		i.`penalty_paid_amount` = COALESCE(payment_totals.`penalty_paid`, GREATEST(i.`paid_amount` - i.`total`, 0));