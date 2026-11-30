ALTER TABLE `news_articles` ADD `revision` integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `news_articles` ADD `deleted` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `news_articles` ADD `last_change` text;--> statement-breakpoint
ALTER TABLE `news_articles` ADD `cleanup` text;