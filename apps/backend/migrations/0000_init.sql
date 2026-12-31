CREATE TABLE `Analytics` (
	`id` text PRIMARY KEY NOT NULL,
	`date` text NOT NULL,
	`appointmentsBooked` integer DEFAULT 0 NOT NULL,
	`emailsSent` integer DEFAULT 0 NOT NULL,
	`emailsOpened` integer DEFAULT 0 NOT NULL,
	`emailsClicked` integer DEFAULT 0 NOT NULL,
	`callsMade` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `Analytics_date_unique` ON `Analytics` (`date`);--> statement-breakpoint
CREATE TABLE `Company` (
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
	CONSTRAINT "Company_status_check" CHECK("Company"."status" in ('HOT_LEAD', 'FOLLOW_UP', 'NEW', 'COLD'))
);
--> statement-breakpoint
CREATE INDEX `Company_portfolioId_idx` ON `Company` (`portfolioId`);--> statement-breakpoint
CREATE INDEX `Company_status_idx` ON `Company` (`status`);--> statement-breakpoint
CREATE TABLE `EmailCampaign` (
	`id` text PRIMARY KEY NOT NULL,
	`companyId` text NOT NULL,
	`serviceType` text NOT NULL,
	`currentStage` integer DEFAULT 0 NOT NULL,
	`nextScheduledAt` integer,
	`isActive` integer DEFAULT true NOT NULL,
	`createdAt` integer NOT NULL,
	`updatedAt` integer NOT NULL,
	FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "EmailCampaign_serviceType_check" CHECK("EmailCampaign"."serviceType" in ('WEBSITE', 'SEO', 'SOCIAL_ADS', 'ORGANIC_SOCIAL', 'AUTOMATIONS'))
);
--> statement-breakpoint
CREATE INDEX `EmailCampaign_companyId_idx` ON `EmailCampaign` (`companyId`);--> statement-breakpoint
CREATE INDEX `EmailCampaign_serviceType_idx` ON `EmailCampaign` (`serviceType`);--> statement-breakpoint
CREATE INDEX `EmailCampaign_nextScheduledAt_idx` ON `EmailCampaign` (`nextScheduledAt`);--> statement-breakpoint
CREATE TABLE `Email` (
	`id` text PRIMARY KEY NOT NULL,
	`campaignId` text NOT NULL,
	`stage` integer NOT NULL,
	`subject` text NOT NULL,
	`body` text NOT NULL,
	`sentAt` integer,
	`openedAt` integer,
	`clickedAt` integer,
	`status` text DEFAULT 'SCHEDULED' NOT NULL,
	`createdAt` integer NOT NULL,
	FOREIGN KEY (`campaignId`) REFERENCES `EmailCampaign`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "Email_status_check" CHECK("Email"."status" in ('SCHEDULED', 'SENT', 'OPENED', 'CLICKED', 'BOUNCED', 'FAILED'))
);
--> statement-breakpoint
CREATE INDEX `Email_campaignId_idx` ON `Email` (`campaignId`);--> statement-breakpoint
CREATE INDEX `Email_status_idx` ON `Email` (`status`);--> statement-breakpoint
CREATE TABLE `Portfolio` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`description` text NOT NULL,
	`userId` text NOT NULL,
	`createdAt` integer NOT NULL,
	`updatedAt` integer NOT NULL,
	FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `Portfolio_userId_idx` ON `Portfolio` (`userId`);--> statement-breakpoint
CREATE TABLE `ServiceStatus` (
	`id` text PRIMARY KEY NOT NULL,
	`companyId` text NOT NULL,
	`hasWebsite` integer DEFAULT false NOT NULL,
	`hasSEO` integer DEFAULT false NOT NULL,
	`hasSocialAds` integer DEFAULT false NOT NULL,
	`hasOrganicSocial` integer DEFAULT false NOT NULL,
	`hasAutomations` integer DEFAULT false NOT NULL,
	`createdAt` integer NOT NULL,
	`updatedAt` integer NOT NULL,
	FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `ServiceStatus_companyId_unique` ON `ServiceStatus` (`companyId`);--> statement-breakpoint
CREATE TABLE `TeamMember` (
	`id` text PRIMARY KEY NOT NULL,
	`companyId` text NOT NULL,
	`name` text NOT NULL,
	`role` text NOT NULL,
	`email` text,
	`phone` text,
	`createdAt` integer NOT NULL,
	`updatedAt` integer NOT NULL,
	FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `TeamMember_companyId_idx` ON `TeamMember` (`companyId`);--> statement-breakpoint
CREATE TABLE `User` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`password` text NOT NULL,
	`name` text NOT NULL,
	`role` text DEFAULT 'CALLER' NOT NULL,
	`createdAt` integer NOT NULL,
	`updatedAt` integer NOT NULL,
	CONSTRAINT "User_role_check" CHECK("User"."role" in ('ADMIN', 'CALLER'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `User_email_unique` ON `User` (`email`);