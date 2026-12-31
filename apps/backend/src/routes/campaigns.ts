import { and, asc, desc, eq, getTableColumns, ne, not } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import { companies, emailCampaigns, emails, SERVICE_TYPES } from '../db/schema';
import { readJson } from '../lib/request';
import { AppError } from '../middleware/errorHandler';
import type { AppEnv } from '../types';

const router = new Hono<AppEnv>();

const DAY_MS = 24 * 60 * 60 * 1000;
const FINAL_STAGE = 5;

// Starting points for each service and stage. {name} becomes the company's name, and
// the user finishes the text before sending it.
const EMAIL_TEMPLATES = {
    WEBSITE: [
        { stage: 0, subject: 'Transform Your Online Presence', body: 'Hi {name}, we noticed your business could benefit from a professional website...' },
        { stage: 1, subject: 'Website Success Stories', body: 'Hi {name}, here are some businesses like yours that transformed with a new website...' },
        { stage: 2, subject: 'Free Website Consultation', body: 'Hi {name}, we\'d like to offer you a free consultation...' },
        { stage: 3, subject: 'Limited Time Website Offer', body: 'Hi {name}, special pricing available this month...' },
        { stage: 4, subject: 'Your Competitors Are Online', body: 'Hi {name}, your competitors are capturing customers online...' },
        { stage: 5, subject: 'Final Opportunity - Website Package', body: 'Hi {name}, this is our final offer for the discounted website package...' },
    ],
    SEO: [
        { stage: 0, subject: 'Get Found on Google', body: 'Hi {name}, is your business showing up when customers search online?...' },
        { stage: 1, subject: 'SEO Case Study', body: 'Hi {name}, see how we helped similar businesses rank #1 on Google...' },
        { stage: 2, subject: 'Free SEO Audit', body: 'Hi {name}, we\'d like to offer you a complimentary SEO audit...' },
        { stage: 3, subject: 'Boost Your Rankings', body: 'Hi {name}, limited spots available for our SEO program...' },
        { stage: 4, subject: 'Losing Customers to Competitors', body: 'Hi {name}, your competitors are ranking above you on Google...' },
        { stage: 5, subject: 'Last Chance - SEO Package', body: 'Hi {name}, final opportunity to secure your spot in our SEO program...' },
    ],
    SOCIAL_ADS: [
        { stage: 0, subject: 'Reach More Customers with Social Ads', body: 'Hi {name}, are you leveraging social media advertising?...' },
        { stage: 1, subject: 'Social Ads ROI Examples', body: 'Hi {name}, see the results our clients are getting from social ads...' },
        { stage: 2, subject: 'Free Social Ads Strategy Session', body: 'Hi {name}, let\'s discuss your social advertising strategy...' },
        { stage: 3, subject: 'Social Ads Campaign Offer', body: 'Hi {name}, special pricing on social media campaigns...' },
        { stage: 4, subject: 'Your Market is on Social Media', body: 'Hi {name}, your target customers are active on social platforms...' },
        { stage: 5, subject: 'Final Call - Social Ads Package', body: 'Hi {name}, last opportunity for discounted social advertising...' },
    ],
    ORGANIC_SOCIAL: [
        { stage: 0, subject: 'Build Your Social Presence', body: 'Hi {name}, is your business active on social media?...' },
        { stage: 1, subject: 'Social Media Success Stories', body: 'Hi {name}, see how businesses grow with consistent social posting...' },
        { stage: 2, subject: 'Free Social Media Consultation', body: 'Hi {name}, let\'s create a social media strategy for your business...' },
        { stage: 3, subject: 'Social Media Management Offer', body: 'Hi {name}, special pricing on social media management...' },
        { stage: 4, subject: 'Stay Top of Mind', body: 'Hi {name}, regular social posting keeps you connected with customers...' },
        { stage: 5, subject: 'Last Opportunity - Social Package', body: 'Hi {name}, final offer for social media management services...' },
    ],
    AUTOMATIONS: [
        { stage: 0, subject: 'Automate Your Business', body: 'Hi {name}, are you spending too much time on repetitive tasks?...' },
        { stage: 1, subject: 'Automation Success Stories', body: 'Hi {name}, see how automation saved our clients 20+ hours per week...' },
        { stage: 2, subject: 'Free Automation Assessment', body: 'Hi {name}, let\'s identify automation opportunities in your business...' },
        { stage: 3, subject: 'Automation Package Offer', body: 'Hi {name}, special pricing on business automation setup...' },
        { stage: 4, subject: 'Work Smarter, Not Harder', body: 'Hi {name}, automation lets you focus on growing your business...' },
        { stage: 5, subject: 'Final Chance - Automation Package', body: 'Hi {name}, last opportunity for discounted automation services...' },
    ],
};

type ServiceType = (typeof SERVICE_TYPES)[number];

// Validation schemas
const createCampaignSchema = z.object({
    companyId: z.string(),
    serviceType: z.enum(SERVICE_TYPES),
});

const updateEmailSchema = z.object({
    subject: z.string().trim().min(1, 'Required').max(500),
    body: z.string().max(20_000),
});

const markSentSchema = z.object({ sent: z.boolean().optional() });

const fillTemplate = (serviceType: ServiceType, stage: number, companyName: string) => {
    const { subject, body } = EMAIL_TEMPLATES[serviceType][stage];
    return { stage, subject, body: body.replaceAll('{name}', () => `${companyName} team`) };
};

const selectWithCompany = (db: AppEnv['Variables']['db']) =>
    db
        .select({
            ...getTableColumns(emailCampaigns),
            companyName: companies.name,
            companyEmail: companies.primaryEmail,
        })
        .from(emailCampaigns)
        .innerJoin(companies, eq(companies.id, emailCampaigns.companyId))
        .$dynamic();

const findCampaign = async (db: AppEnv['Variables']['db'], id: string) => {
    const [[campaign], campaignEmails] = await db.batch([
        selectWithCompany(db).where(eq(emailCampaigns.id, id)),
        db.select().from(emails).where(eq(emails.campaignId, id)).orderBy(asc(emails.stage)),
    ]);
    if (!campaign) {
        throw new AppError('Campaign not found', 404);
    }
    return { ...campaign, emails: campaignEmails };
};

// Get all campaigns
router.get('/', async (c) => {
    const { companyId, serviceType, isActive } = c.req.query();

    const campaigns = await selectWithCompany(c.get('db'))
        .where(and(
            companyId ? eq(emailCampaigns.companyId, companyId) : undefined,
            serviceType ? eq(emailCampaigns.serviceType, serviceType as ServiceType) : undefined,
            isActive !== undefined ? eq(emailCampaigns.isActive, isActive === 'true') : undefined,
        ))
        .orderBy(desc(emailCampaigns.createdAt));

    return c.json({ status: 'success', data: { campaigns } });
});

// Get campaign by ID
router.get('/:id', async (c) => {
    const campaign = await findCampaign(c.get('db'), c.req.param('id'));
    return c.json({ status: 'success', data: { campaign } });
});

// Create campaign with its first email
router.post('/', async (c) => {
    const { companyId, serviceType } = createCampaignSchema.parse(await readJson(c));
    const db = c.get('db');

    const [[company], [existing]] = await db.batch([
        db.select({ name: companies.name }).from(companies).where(eq(companies.id, companyId)),
        db.select({ id: emailCampaigns.id })
            .from(emailCampaigns)
            .where(and(eq(emailCampaigns.companyId, companyId), eq(emailCampaigns.serviceType, serviceType))),
    ]);
    if (!company) {
        throw new AppError('Company not found', 404);
    }
    if (existing) {
        throw new AppError('This company already has a campaign for this service', 409);
    }

    const id = crypto.randomUUID();
    await db.batch([
        db.insert(emailCampaigns).values({ id, companyId, serviceType, nextScheduledAt: new Date(Date.now() + DAY_MS) }),
        db.insert(emails).values({ campaignId: id, ...fillTemplate(serviceType, 0, company.name) }),
    ]);

    return c.json({ status: 'success', data: { campaign: await findCampaign(db, id) } }, 201);
});

// Progress campaign to next stage
router.post('/:id/progress', async (c) => {
    const id = c.req.param('id');
    const db = c.get('db');

    const [campaign] = await selectWithCompany(db).where(eq(emailCampaigns.id, id));
    if (!campaign) {
        throw new AppError('Campaign not found', 404);
    }
    if (campaign.currentStage >= FINAL_STAGE) {
        throw new AppError('Campaign already at final stage', 400);
    }

    const nextStage = campaign.currentStage + 1;
    await db.batch([
        db.update(emailCampaigns)
            .set({ currentStage: nextStage, nextScheduledAt: new Date(Date.now() + 3 * DAY_MS) })
            .where(eq(emailCampaigns.id, id)),
        db.insert(emails).values({ campaignId: id, ...fillTemplate(campaign.serviceType, nextStage, campaign.companyName) }),
    ]);

    return c.json({ status: 'success', data: { campaign: await findCampaign(db, id) } });
});

// Pause/Resume campaign
router.patch('/:id/toggle', async (c) => {
    const [campaign] = await c.get('db')
        .update(emailCampaigns)
        .set({ isActive: not(emailCampaigns.isActive) })
        .where(eq(emailCampaigns.id, c.req.param('id')))
        .returning();
    if (!campaign) {
        throw new AppError('Campaign not found', 404);
    }

    return c.json({ status: 'success', data: { campaign } });
});

// Get email templates for a service
router.get('/templates/:serviceType', (c) => {
    const serviceType = c.req.param('serviceType');
    if (!Object.hasOwn(EMAIL_TEMPLATES, serviceType)) {
        throw new AppError('Invalid service type', 400);
    }

    return c.json({ status: 'success', data: { templates: EMAIL_TEMPLATES[serviceType as ServiceType] } });
});

// Edit an email that has not been sent yet
router.put('/emails/:id', async (c) => {
    const { subject, body } = updateEmailSchema.parse(await readJson(c));

    const [email] = await c.get('db')
        .update(emails)
        .set({ subject, body })
        .where(and(eq(emails.id, c.req.param('id')), ne(emails.status, 'SENT')))
        .returning();
    if (!email) {
        throw new AppError('Email not found or already sent', 404);
    }

    return c.json({ status: 'success', data: { email } });
});

// Mark email as sent, or as not sent with { sent: false }
router.patch('/emails/:id/sent', async (c) => {
    const { sent = true } = markSentSchema.parse(await readJson(c));

    const [email] = await c.get('db')
        .update(emails)
        .set(sent ? { status: 'SENT', sentAt: new Date() } : { status: 'SCHEDULED', sentAt: null })
        .where(eq(emails.id, c.req.param('id')))
        .returning();
    if (!email) {
        throw new AppError('Email not found', 404);
    }

    return c.json({ status: 'success', data: { email } });
});

export default router;
