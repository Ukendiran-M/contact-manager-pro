import { and, desc, eq, sql } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import { jsonObjects } from '../db/json';
import { COMPANY_STATUSES, companies, serviceStatuses } from '../db/schema';
import { readJson } from '../lib/request';
import { AppError } from '../middleware/errorHandler';
import type { AppEnv } from '../types';

const router = new Hono<AppEnv>();

// Validation schemas
const serviceFields = {
    hasWebsite: z.boolean().optional(),
    hasSEO: z.boolean().optional(),
    hasSocialAds: z.boolean().optional(),
    hasOrganicSocial: z.boolean().optional(),
    hasAutomations: z.boolean().optional(),
};

const LEAD_SCORE_RULE = 'Must be a whole number from 0 to 100';

const createCompanySchema = z.object({
    name: z.string().trim().min(1, 'Required'),
    industry: z.string().trim().min(1, 'Required'),
    portfolioId: z.string(),
    primaryPhone: z.string(),
    primaryEmail: z.literal('').or(z.string().trim().email()).optional().nullable(),
    notes: z.string().optional().nullable(),
    status: z.enum(COMPANY_STATUSES).optional(),
    ...serviceFields,
    city: z.string().optional().nullable(),
    websiteUrl: z.string().optional().nullable(),
    googleRating: z.number().optional().nullable(),
    reviewCount: z.number().int('Must be a whole number').optional().nullable(),
    websiteQuality: z.string().optional().nullable(),
    socialMediaWeak: z.boolean().optional().nullable(),
    decisionMaker: z.string().optional().nullable(),
    nextFollowUpDate: z.string().datetime().optional().nullable(),
    leadScore: z.number().int(LEAD_SCORE_RULE).min(0, LEAD_SCORE_RULE).max(100, LEAD_SCORE_RULE).optional().nullable(),
});

const updateCompanySchema = createCompanySchema.partial();

/** Splits a validated body into Company columns and ServiceStatus columns. */
const splitCompanyData = <T extends z.infer<typeof updateCompanySchema>>(data: T) => {
    const { hasWebsite, hasSEO, hasSocialAds, hasOrganicSocial, hasAutomations, nextFollowUpDate, ...company } = data;
    return {
        company: {
            ...company,
            // undefined leaves the column alone, null clears it
            nextFollowUpDate: nextFollowUpDate ? new Date(nextFollowUpDate) : (nextFollowUpDate as null | undefined),
        },
        services: { hasWebsite, hasSEO, hasSocialAds, hasOrganicSocial, hasAutomations },
    };
};

const findCompany = async (db: AppEnv['Variables']['db'], id: string) => {
    const [row] = await db
        .select({ company: companies, serviceStatus: serviceStatuses })
        .from(companies)
        .leftJoin(serviceStatuses, eq(serviceStatuses.companyId, companies.id))
        .where(eq(companies.id, id));
    if (!row) {
        throw new AppError('Company not found', 404);
    }
    return { ...row.company, serviceStatus: row.serviceStatus };
};

const [companyJson, moreCompanyJson] = jsonObjects(companies);
const [serviceStatusJson] = jsonObjects(serviceStatuses);

// Get all companies
router.get('/', async (c) => {
    const { portfolioId, status } = c.req.query();

    const rows = await c.get('db')
        .select({
            company: companyJson,
            more: moreCompanyJson,
            serviceStatus: sql<string | null>`case when ${serviceStatuses.id} is not null then ${serviceStatusJson} end`,
        })
        .from(companies)
        .leftJoin(serviceStatuses, eq(serviceStatuses.companyId, companies.id))
        .where(and(
            portfolioId ? eq(companies.portfolioId, portfolioId) : undefined,
            status ? eq(companies.status, status as (typeof COMPANY_STATUSES)[number]) : undefined,
        ))
        .orderBy(desc(companies.createdAt));

    // Merge the objects as text, without parsing them
    const items = rows.map(({ company, more, serviceStatus }) =>
        `${company.slice(0, -1)},${more.slice(1, -1)},"serviceStatus":${serviceStatus ?? 'null'}}`
    );

    return c.body(`{"status":"success","data":{"companies":[${items.join(',')}]}}`, 200, {
        'Content-Type': 'application/json',
    });
});

// Get company by ID
router.get('/:id', async (c) => {
    const company = await findCompany(c.get('db'), c.req.param('id'));
    return c.json({ status: 'success', data: { company } });
});

// Create company
router.post('/', async (c) => {
    const { company: companyData, services } = splitCompanyData(createCompanySchema.parse(await readJson(c)));
    const db = c.get('db');

    const id = crypto.randomUUID();
    const [[company], [serviceStatus]] = await db.batch([
        db.insert(companies).values({ ...companyData, id }).returning(),
        db.insert(serviceStatuses).values({ ...services, companyId: id }).returning(),
    ]);

    return c.json({ status: 'success', data: { company: { ...company, serviceStatus } } }, 201);
});

// Update company
router.put('/:id', async (c) => {
    const id = c.req.param('id');
    const { company, services } = splitCompanyData(updateCompanySchema.parse(await readJson(c)));
    const db = c.get('db');

    const [updated] = await db
        .update(companies)
        .set({ ...company, updatedAt: new Date() })
        .where(eq(companies.id, id))
        .returning({ id: companies.id });
    if (!updated) {
        throw new AppError('Company not found', 404);
    }

    // Create or update the service status if any service fields were provided
    if (Object.values(services).some((value) => value !== undefined)) {
        await db
            .insert(serviceStatuses)
            .values({ ...services, companyId: id })
            .onConflictDoUpdate({ target: serviceStatuses.companyId, set: { ...services, updatedAt: new Date() } });
    }

    return c.json({ status: 'success', data: { company: await findCompany(db, id) } });
});

// Delete company
router.delete('/:id', async (c) => {
    const [deleted] = await c.get('db')
        .delete(companies)
        .where(eq(companies.id, c.req.param('id')))
        .returning({ id: companies.id });
    if (!deleted) {
        throw new AppError('Company not found', 404);
    }

    return c.body(null, 204);
});

// Get service gaps for a company
router.get('/:id/service-gaps', async (c) => {
    const { serviceStatus } = await findCompany(c.get('db'), c.req.param('id'));

    const gaps: string[] = [];
    if (!serviceStatus?.hasWebsite) gaps.push('WEBSITE');
    if (!serviceStatus?.hasSEO) gaps.push('SEO');
    if (!serviceStatus?.hasSocialAds) gaps.push('SOCIAL_ADS');
    if (!serviceStatus?.hasOrganicSocial) gaps.push('ORGANIC_SOCIAL');
    if (!serviceStatus?.hasAutomations) gaps.push('AUTOMATIONS');

    return c.json({ status: 'success', data: { gaps } });
});

export default router;
