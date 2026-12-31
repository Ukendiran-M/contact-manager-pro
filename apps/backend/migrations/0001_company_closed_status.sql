-- Allows the CLOSED ("Client") status. SQLite cannot change a CHECK, so Company has to be rebuilt.
-- Edited by hand: D1 ignores the "foreign_keys=OFF" that drizzle-kit generates, so dropping Company
-- would delete every linked row through ON DELETE CASCADE. They are set aside first and put back after.
CREATE TABLE `__keep_ServiceStatus` AS SELECT * FROM `ServiceStatus`;
--> statement-breakpoint
CREATE TABLE `__keep_TeamMember` AS SELECT * FROM `TeamMember`;
--> statement-breakpoint
CREATE TABLE `__keep_EmailCampaign` AS SELECT * FROM `EmailCampaign`;
--> statement-breakpoint
CREATE TABLE `__keep_Email` AS SELECT * FROM `Email`;
--> statement-breakpoint
CREATE TABLE `__new_Company` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`industry` text NOT NULL,
	`portfolioId` text NOT NULL,
	`primaryPhone` text NOT NULL,
	`primaryEmail` text,
	`notes` text,
	`status` text DEFAULT 'NEW' NOT NULL,
	`lastContactDate` integer,
	`createdAt` integer NOT NULL,
	`updatedAt` integer NOT NULL,
	`city` text,
	`decisionMaker` text,
	`googleRating` real,
	`leadScore` integer,
	`nextFollowUpDate` integer,
	`reviewCount` integer,
	`socialMediaWeak` integer,
	`websiteQuality` text,
	`websiteUrl` text,
	FOREIGN KEY (`portfolioId`) REFERENCES `Portfolio`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "Company_status_check" CHECK("__new_Company"."status" in ('HOT_LEAD', 'FOLLOW_UP', 'NEW', 'COLD', 'CLOSED'))
);
--> statement-breakpoint
INSERT INTO `__new_Company`("id", "name", "industry", "portfolioId", "primaryPhone", "primaryEmail", "notes", "status", "lastContactDate", "createdAt", "updatedAt", "city", "decisionMaker", "googleRating", "leadScore", "nextFollowUpDate", "reviewCount", "socialMediaWeak", "websiteQuality", "websiteUrl") SELECT "id", "name", "industry", "portfolioId", "primaryPhone", "primaryEmail", "notes", "status", "lastContactDate", "createdAt", "updatedAt", "city", "decisionMaker", "googleRating", "leadScore", "nextFollowUpDate", "reviewCount", "socialMediaWeak", "websiteQuality", "websiteUrl" FROM `Company`;
--> statement-breakpoint
DELETE FROM `Email`;
--> statement-breakpoint
DELETE FROM `EmailCampaign`;
--> statement-breakpoint
DELETE FROM `TeamMember`;
--> statement-breakpoint
DELETE FROM `ServiceStatus`;
--> statement-breakpoint
DROP TABLE `Company`;
--> statement-breakpoint
ALTER TABLE `__new_Company` RENAME TO `Company`;
--> statement-breakpoint
CREATE INDEX `Company_portfolioId_idx` ON `Company` (`portfolioId`);
--> statement-breakpoint
CREATE INDEX `Company_status_idx` ON `Company` (`status`);
--> statement-breakpoint
INSERT INTO `ServiceStatus` SELECT * FROM `__keep_ServiceStatus`;
--> statement-breakpoint
INSERT INTO `TeamMember` SELECT * FROM `__keep_TeamMember`;
--> statement-breakpoint
INSERT INTO `EmailCampaign` SELECT * FROM `__keep_EmailCampaign`;
--> statement-breakpoint
INSERT INTO `Email` SELECT * FROM `__keep_Email`;
--> statement-breakpoint
DROP TABLE `__keep_ServiceStatus`;
--> statement-breakpoint
DROP TABLE `__keep_TeamMember`;
--> statement-breakpoint
DROP TABLE `__keep_EmailCampaign`;
--> statement-breakpoint
DROP TABLE `__keep_Email`;
