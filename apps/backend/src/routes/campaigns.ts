import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { asyncHandler, AppError } from '../middleware/errorHandler';
import { prisma } from '../lib/prisma';

const router = Router();

// Email templates for each service and stage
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

// Validation schemas
const createCampaignSchema = z.object({
    companyId: z.string(),
    serviceType: z.enum(['WEBSITE', 'SEO', 'SOCIAL_ADS', 'ORGANIC_SOCIAL', 'AUTOMATIONS']),
});

// Get all campaigns
router.get(
    '/',
    asyncHandler(async (req: Request, res: Response) => {
        const { companyId, serviceType, isActive } = req.query;

        const where: any = {};

        if (companyId) {
            where.companyId = companyId as string;
        }

        if (serviceType) {
            where.serviceType = serviceType as string;
        }

        if (isActive !== undefined) {
            where.isActive = isActive === 'true';
        }

        const campaigns = await prisma.emailCampaign.findMany({
            where,
            orderBy: { createdAt: 'desc' },
        });

        res.json({
            status: 'success',
            data: { campaigns },
        });
    })
);

// Get campaign by ID
router.get(
    '/:id',
    asyncHandler(async (req: Request, res: Response) => {
        const campaign = await prisma.emailCampaign.findUnique({
            where: { id: req.params.id },
            include: {
                emails: {
                    orderBy: { stage: 'asc' },
                },
            },
        });

        if (!campaign) {
            throw new AppError('Campaign not found', 404);
        }

        res.json({
            status: 'success',
            data: { campaign },
        });
    })
);

// Create campaign
router.post(
    '/',
    asyncHandler(async (req: Request, res: Response) => {
        const data = createCampaignSchema.parse(req.body);

        // Create campaign with first email
        const template = EMAIL_TEMPLATES[data.serviceType][0];

        const campaign = await prisma.emailCampaign.create({
            data: {
                companyId: data.companyId,
                serviceType: data.serviceType,
                currentStage: 0,
                isActive: true,
                nextScheduledAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours from now
                emails: {
                    create: {
                        stage: 0,
                        subject: template.subject,
                        body: template.body,
                        status: 'SCHEDULED',
                    },
                },
            },
            include: {
                emails: true,
            },
        });

        res.status(201).json({
            status: 'success',
            data: { campaign },
        });
    })
);

// Progress campaign to next stage
router.post(
    '/:id/progress',
    asyncHandler(async (req: Request, res: Response) => {
        const campaign = await prisma.emailCampaign.findUnique({
            where: { id: req.params.id },
        });

        if (!campaign) {
            throw new AppError('Campaign not found', 404);
        }

        if (campaign.currentStage >= 5) {
            throw new AppError('Campaign already at final stage', 400);
        }

        const nextStage = campaign.currentStage + 1;
        const template = EMAIL_TEMPLATES[campaign.serviceType as keyof typeof EMAIL_TEMPLATES][nextStage];

        // Update campaign and create next email
        const updatedCampaign = await prisma.emailCampaign.update({
            where: { id: req.params.id },
            data: {
                currentStage: nextStage,
                nextScheduledAt: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000), // 3 days from now
                emails: {
                    create: {
                        stage: nextStage,
                        subject: template.subject,
                        body: template.body,
                        status: 'SCHEDULED',
                    },
                },
            },
            include: {
                emails: true,
            },
        });

        res.json({
            status: 'success',
            data: { campaign: updatedCampaign },
        });
    })
);

// Pause/Resume campaign
router.patch(
    '/:id/toggle',
    asyncHandler(async (req: Request, res: Response) => {
        const campaign = await prisma.emailCampaign.findUnique({
            where: { id: req.params.id },
        });

        if (!campaign) {
            throw new AppError('Campaign not found', 404);
        }

        const updatedCampaign = await prisma.emailCampaign.update({
            where: { id: req.params.id },
            data: {
                isActive: !campaign.isActive,
            },
        });

        res.json({
            status: 'success',
            data: { campaign: updatedCampaign },
        });
    })
);

// Get email templates for a service
router.get(
    '/templates/:serviceType',
    asyncHandler(async (req: Request, res: Response) => {
        const { serviceType } = req.params;

        if (!EMAIL_TEMPLATES[serviceType as keyof typeof EMAIL_TEMPLATES]) {
            throw new AppError('Invalid service type', 400);
        }

        res.json({
            status: 'success',
            data: { templates: EMAIL_TEMPLATES[serviceType as keyof typeof EMAIL_TEMPLATES] },
        });
    })
);

// Mark email as sent
router.patch(
    '/emails/:id/sent',
    asyncHandler(async (req: Request, res: Response) => {
        const email = await prisma.email.update({
            where: { id: req.params.id },
            data: {
                status: 'SENT',
                sentAt: new Date(),
            },
        });

        res.json({
            status: 'success',
            data: { email },
        });
    })
);

export default router;
