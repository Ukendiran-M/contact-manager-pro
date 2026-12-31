import { sql } from 'drizzle-orm';
import { check, index, integer, real, sqliteTable, text, type AnySQLiteColumn } from 'drizzle-orm/sqlite-core';

export const ROLES = ['ADMIN', 'CALLER'] as const;
// CLOSED is shown as "Client"
export const COMPANY_STATUSES = ['HOT_LEAD', 'FOLLOW_UP', 'NEW', 'COLD', 'CLOSED'] as const;
export const SERVICE_TYPES = ['WEBSITE', 'SEO', 'SOCIAL_ADS', 'ORGANIC_SOCIAL', 'AUTOMATIONS'] as const;
export const ACTIVITY_TYPES = ['CALL', 'APPOINTMENT'] as const;
export const EMAIL_STATUSES = ['SCHEDULED', 'SENT', 'OPENED', 'CLICKED', 'BOUNCED', 'FAILED'] as const;

// SQLite has no enum, boolean or timestamp types: enums are text with a CHECK,
// booleans are 0/1, and timestamps are UTC epoch milliseconds. Drizzle maps the
// last two back to boolean/Date, so the JSON the API returns is unchanged.
const id = () => text('id').primaryKey().$defaultFn(() => crypto.randomUUID());
const timestamp = (name: string) => integer(name, { mode: 'timestamp_ms' });
const createdAt = () => timestamp('createdAt').notNull().$defaultFn(() => new Date());
const updatedAt = () => timestamp('updatedAt').notNull().$defaultFn(() => new Date()).$onUpdateFn(() => new Date());
const oneOf = (name: string, column: AnySQLiteColumn, values: readonly string[]) =>
    check(name, sql`${column} in (${sql.raw(values.map((value) => `'${value}'`).join(', '))})`);

export const users = sqliteTable('User', {
    id: id(),
    email: text('email').notNull().unique(),
    password: text('password').notNull(),
    name: text('name').notNull(),
    role: text('role', { enum: ROLES }).notNull().default('CALLER'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
}, (t) => [oneOf('User_role_check', t.role, ROLES)]);

export const portfolios = sqliteTable('Portfolio', {
    id: id(),
    name: text('name').notNull(),
    description: text('description').notNull(),
    userId: text('userId').notNull().references(() => users.id, { onDelete: 'cascade' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
}, (t) => [index('Portfolio_userId_idx').on(t.userId)]);

export const companies = sqliteTable('Company', {
    id: id(),
    name: text('name').notNull(),
    industry: text('industry').notNull(),
    portfolioId: text('portfolioId').notNull().references(() => portfolios.id, { onDelete: 'cascade' }),
    primaryPhone: text('primaryPhone').notNull(),
    primaryEmail: text('primaryEmail'),
    notes: text('notes'),
    status: text('status', { enum: COMPANY_STATUSES }).notNull().default('NEW'),
    lastContactDate: timestamp('lastContactDate'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    city: text('city'),
    decisionMaker: text('decisionMaker'),
    googleRating: real('googleRating'),
    leadScore: integer('leadScore'),
    nextFollowUpDate: timestamp('nextFollowUpDate'),
    reviewCount: integer('reviewCount'),
    socialMediaWeak: integer('socialMediaWeak', { mode: 'boolean' }),
    websiteQuality: text('websiteQuality'),
    websiteUrl: text('websiteUrl'),
}, (t) => [
    index('Company_portfolioId_idx').on(t.portfolioId),
    index('Company_status_idx').on(t.status),
    oneOf('Company_status_check', t.status, COMPANY_STATUSES),
]);

export const serviceStatuses = sqliteTable('ServiceStatus', {
    id: id(),
    companyId: text('companyId').notNull().unique().references(() => companies.id, { onDelete: 'cascade' }),
    hasWebsite: integer('hasWebsite', { mode: 'boolean' }).notNull().default(false),
    hasSEO: integer('hasSEO', { mode: 'boolean' }).notNull().default(false),
    hasSocialAds: integer('hasSocialAds', { mode: 'boolean' }).notNull().default(false),
    hasOrganicSocial: integer('hasOrganicSocial', { mode: 'boolean' }).notNull().default(false),
    hasAutomations: integer('hasAutomations', { mode: 'boolean' }).notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
});

export const teamMembers = sqliteTable('TeamMember', {
    id: id(),
    companyId: text('companyId').notNull().references(() => companies.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    role: text('role').notNull(),
    email: text('email'),
    phone: text('phone'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
}, (t) => [index('TeamMember_companyId_idx').on(t.companyId)]);

/** Calls made to a company and appointments booked with it. */
export const activities = sqliteTable('Activity', {
    id: id(),
    companyId: text('companyId').notNull().references(() => companies.id, { onDelete: 'cascade' }),
    userId: text('userId').references(() => users.id, { onDelete: 'set null' }),
    type: text('type', { enum: ACTIVITY_TYPES }).notNull(),
    notes: text('notes'),
    // When the appointment takes place
    scheduledAt: timestamp('scheduledAt'),
    createdAt: createdAt(),
}, (t) => [
    index('Activity_companyId_idx').on(t.companyId),
    index('Activity_createdAt_idx').on(t.createdAt),
    oneOf('Activity_type_check', t.type, ACTIVITY_TYPES),
]);

export const emailCampaigns = sqliteTable('EmailCampaign', {
    id: id(),
    companyId: text('companyId').notNull().references(() => companies.id, { onDelete: 'cascade' }),
    serviceType: text('serviceType', { enum: SERVICE_TYPES }).notNull(),
    currentStage: integer('currentStage').notNull().default(0),
    nextScheduledAt: timestamp('nextScheduledAt'),
    isActive: integer('isActive', { mode: 'boolean' }).notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
}, (t) => [
    index('EmailCampaign_companyId_idx').on(t.companyId),
    index('EmailCampaign_serviceType_idx').on(t.serviceType),
    index('EmailCampaign_nextScheduledAt_idx').on(t.nextScheduledAt),
    oneOf('EmailCampaign_serviceType_check', t.serviceType, SERVICE_TYPES),
]);

export const emails = sqliteTable('Email', {
    id: id(),
    campaignId: text('campaignId').notNull().references(() => emailCampaigns.id, { onDelete: 'cascade' }),
    stage: integer('stage').notNull(),
    subject: text('subject').notNull(),
    body: text('body').notNull(),
    sentAt: timestamp('sentAt'),
    openedAt: timestamp('openedAt'),
    clickedAt: timestamp('clickedAt'),
    status: text('status', { enum: EMAIL_STATUSES }).notNull().default('SCHEDULED'),
    createdAt: createdAt(),
}, (t) => [
    index('Email_campaignId_idx').on(t.campaignId),
    index('Email_status_idx').on(t.status),
    oneOf('Email_status_check', t.status, EMAIL_STATUSES),
]);

export const analytics = sqliteTable('Analytics', {
    id: id(),
    // Calendar day as YYYY-MM-DD
    date: text('date').notNull().unique().$defaultFn(() => new Date().toISOString().slice(0, 10)),
    appointmentsBooked: integer('appointmentsBooked').notNull().default(0),
    emailsSent: integer('emailsSent').notNull().default(0),
    emailsOpened: integer('emailsOpened').notNull().default(0),
    emailsClicked: integer('emailsClicked').notNull().default(0),
    callsMade: integer('callsMade').notNull().default(0),
});
