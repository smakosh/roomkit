DELETE FROM `rate_limit` WHERE `rowid` NOT IN (SELECT min(`rowid`) FROM `rate_limit` GROUP BY `key`);--> statement-breakpoint
CREATE UNIQUE INDEX `rate_limit_key_unique` ON `rate_limit` (`key`);