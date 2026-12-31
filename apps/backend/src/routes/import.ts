import { asc, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import { COMPANY_STATUSES, companies as companiesTable, portfolios, serviceStatuses } from '../db/schema';
import { readJson } from '../lib/request';
import type { AppEnv } from '../types';

const router = new Hono<AppEnv>();

const IMPORT_TEMPLATE = `Company Name,Industry,Primary Phone,Primary Email,Status,City,Decision Maker,Google Rating,Review Count,Website Quality,Social Media Weak,Website URL,Lead Score,Next Follow Up Date,Last Contact Date,Notes,Website,SEO,Social Ads,Organic Social,Automations
Acme Corporation,Technology,(555) 123-4567,contact@acme.com,NEW,New York,John Doe,4.5,120,Good,No,https://acme.com,80,2026-06-10,2026-06-01,Met at tech conference,Yes,No,No,No,No
Global Healthcare Inc,Healthcare,(555) 234-5678,info@globalhc.com,HOT_LEAD,Boston,Jane Smith,4.8,50,Excellent,Yes,https://globalhc.com,95,2026-06-12,2026-06-05,Interested in SEO package,Yes,Yes,No,Yes,No
Manufacturing Co,Manufacturing,(555) 345-6789,sales@mfgco.com,FOLLOW_UP,Chicago,Mike Johnson,3.9,20,Poor,Yes,https://mfgco.com,40,2026-06-15,2026-05-20,Needs website development,No,No,No,No,No`;

// Validation schema for bulk import
const bulkImportSchema = z.object({
    portfolioId: z.string(),
    companies: z.array(z.object({
        name: z.string().min(1, 'Company name is required'),
        industry: z.string().min(1, 'Industry is required'),
        primaryPhone: z.string().optional().default(''),
        primaryEmail: z.string().email('Invalid email format').optional().nullable().or(z.literal('')),
        status: z.enum(COMPANY_STATUSES).optional(),
        notes: z.string().optional(),
        city: z.string().nullable().optional(),
        websiteUrl: z.string().nullable().optional(),
        googleRating: z.number().nullable().optional(),
        reviewCount: z.number().nullable().optional(),
        websiteQuality: z.string().nullable().optional(),
        socialMediaWeak: z.boolean().nullable().optional(),
        decisionMaker: z.string().nullable().optional(),
        leadScore: z.number().nullable().optional(),
        nextFollowUpDate: z.string().nullable().optional(),
        lastContactDate: z.string().nullable().optional(),
        serviceStatus: z.object({
            hasWebsite: z.boolean().optional(),
            hasSEO: z.boolean().optional(),
            hasSocialAds: z.boolean().optional(),
            hasOrganicSocial: z.boolean().optional(),
            hasAutomations: z.boolean().optional(),
        }).optional(),
    })),
});

type ImportRow = z.infer<typeof bulkImportSchema>['companies'][number];

const toTimestamp = (value: string | null | undefined, field: string): number | null => {
    if (!value) return null;
    const time = new Date(value).getTime();
    if (Number.isNaN(time)) throw new Error(`Invalid ${field}: "${value}"`);
    return time;
};

const toInteger = (value: number | null | undefined, field: string): number | null => {
    if (value == null) return null;
    if (!Number.isInteger(value)) throw new Error(`Invalid ${field}: ${value} is not a whole number`);
    return value;
};

const toRecords = (row: ImportRow, portfolioId: string, now: number) => {
    const id = crypto.randomUUID();
    return {
        company: {
            id,
            name: row.name,
            industry: row.industry,
            portfolioId,
            primaryPhone: row.primaryPhone,
            primaryEmail: row.primaryEmail || '',
            notes: row.notes ?? null,
            status: row.status || 'NEW',
            lastContactDate: toTimestamp(row.lastContactDate, 'lastContactDate'),
            createdAt: now,
            updatedAt: now,
            city: row.city ?? null,
            decisionMaker: row.decisionMaker ?? null,
            googleRating: row.googleRating ?? null,
            leadScore: toInteger(row.leadScore, 'leadScore'),
            nextFollowUpDate: toTimestamp(row.nextFollowUpDate, 'nextFollowUpDate'),
            reviewCount: toInteger(row.reviewCount, 'reviewCount'),
            socialMediaWeak: row.socialMediaWeak ?? null,
            websiteQuality: row.websiteQuality ?? null,
            websiteUrl: row.websiteUrl ?? null,
        } satisfies Record<keyof typeof companiesTable.$inferSelect, unknown>,
        serviceStatus: {
            id: crypto.randomUUID(),
            companyId: id,
            hasWebsite: row.serviceStatus?.hasWebsite ?? false,
            hasSEO: row.serviceStatus?.hasSEO ?? false,
            hasSocialAds: row.serviceStatus?.hasSocialAds ?? false,
            hasOrganicSocial: row.serviceStatus?.hasOrganicSocial ?? false,
            hasAutomations: row.serviceStatus?.hasAutomations ?? false,
            createdAt: now,
            updatedAt: now,
        } satisfies Record<keyof typeof serviceStatuses.$inferSelect, unknown>,
    };
};

// D1 allows 100 bound parameters per query, so rows are sent as a single JSON
// parameter and expanded in SQL.
const ROWS_PER_STATEMENT = 500;

const insertRows = (d1: D1Database, table: string, rows: Record<string, unknown>[]): D1PreparedStatement[] => {
    const columns = Object.keys(rows[0]);
    const query = `INSERT INTO "${table}" (${columns.map((name) => `"${name}"`).join(', ')})
        SELECT ${columns.map((name) => `value ->> '$.${name}'`).join(', ')} FROM json_each(?)`;

    const statements = [];
    for (let i = 0; i < rows.length; i += ROWS_PER_STATEMENT) {
        statements.push(d1.prepare(query).bind(JSON.stringify(rows.slice(i, i + ROWS_PER_STATEMENT))));
    }
    return statements;
};

/** The requested portfolio, or the user's oldest one (created if needed) when it does not exist. */
const resolvePortfolioId = async (db: AppEnv['Variables']['db'], portfolioId: string, userId: string) => {
    const [requested] = await db.select({ id: portfolios.id }).from(portfolios).where(eq(portfolios.id, portfolioId));
    if (requested) return requested.id;

    const [fallback] = await db
        .select({ id: portfolios.id })
        .from(portfolios)
        .where(eq(portfolios.userId, userId))
        .orderBy(asc(portfolios.createdAt))
        .limit(1);
    if (fallback) return fallback.id;

    const [created] = await db
        .insert(portfolios)
        .values({ name: 'Default Portfolio', description: 'Created automatically for imports', userId })
        .returning({ id: portfolios.id });
    return created.id;
};

// Bulk import companies
router.post('/bulk-import', async (c) => {
    const { portfolioId, companies } = bulkImportSchema.parse(await readJson(c));
    const validPortfolioId = await resolvePortfolioId(c.get('db'), portfolioId, c.get('user').userId);

    const now = Date.now();
    const valid: { row: number; records: ReturnType<typeof toRecords> }[] = [];
    const errors: { row: number; error: string; data: ImportRow }[] = [];

    companies.forEach((company, index) => {
        try {
            valid.push({ row: index + 1, records: toRecords(company, validPortfolioId, now) });
        } catch (error) {
            errors.push({ row: index + 1, error: (error as Error).message, data: company });
        }
    });

    if (valid.length > 0) {
        await c.env.DB.batch([
            ...insertRows(c.env.DB, 'Company', valid.map(({ records }) => records.company)),
            ...insertRows(c.env.DB, 'ServiceStatus', valid.map(({ records }) => records.serviceStatus)),
        ]);
    }

    const toDate = (time: number | null) => (time === null ? null : new Date(time));
    const success = valid.map(({ row, records: { company } }) => ({
        row,
        company: {
            ...company,
            createdAt: toDate(company.createdAt),
            updatedAt: toDate(company.updatedAt),
            lastContactDate: toDate(company.lastContactDate),
            nextFollowUpDate: toDate(company.nextFollowUpDate),
        },
    }));

    return c.json({
        status: 'success',
        data: { imported: success.length, failed: errors.length, results: { success, errors } },
    }, 201);
});

// Download CSV template
router.get('/import-template', (c) =>
    c.body(IMPORT_TEMPLATE, 200, {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename=companies_import_template.csv',
    })
);

export default router;
