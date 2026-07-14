-- Lemon Squeezy subscription state — written by /api/lemon/webhook on
-- subscription_created / _updated / _cancelled / _expired / _payment_failed.
-- Used by initial-state SSE so we don't have to query LS API per page load.
ALTER TABLE `users` ADD COLUMN `ls_customer_id` text;--> statement-breakpoint
ALTER TABLE `users` ADD COLUMN `ls_subscription_id` text;--> statement-breakpoint
ALTER TABLE `users` ADD COLUMN `plan_name` text;
