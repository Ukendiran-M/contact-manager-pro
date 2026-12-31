CREATE TABLE `Activity` (
	`id` text PRIMARY KEY NOT NULL,
	`companyId` text NOT NULL,
	`userId` text,
	`type` text NOT NULL,
	`notes` text,
	`scheduledAt` integer,
	`createdAt` integer NOT NULL,
	FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "Activity_type_check" CHECK("Activity"."type" in ('CALL', 'APPOINTMENT'))
);
--> statement-breakpoint
CREATE INDEX `Activity_companyId_idx` ON `Activity` (`companyId`);--> statement-breakpoint
CREATE INDEX `Activity_createdAt_idx` ON `Activity` (`createdAt`);