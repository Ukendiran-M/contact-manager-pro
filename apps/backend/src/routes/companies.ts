import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { asyncHandler, AppError } from '../middleware/errorHandler';
import { prisma } from '../lib/prisma';

const router = Router();

// Validation schemas
const createCompanySchema = z.object({
    name: z.string().min(2),
    industry: z.string().min(2),
    portfolioId: z.string(),
    primaryPhone: z.string(),
    primaryEmail: z.string().email(),
    notes: z.string().optional(),
    status: z.enum(['HOT_LEAD', 'FOLLOW_UP', 'NEW', 'COLD']).optional(),
    hasWebsite: z.boolean().optional(),
    hasSEO: z.boolean().optional(),
    hasSocialAds: z.boolean().optional(),
    hasOrganicSocial: z.boolean().optional(),
    hasAutomations: z.boolean().optional(),
    city: z.string().optional().nullable(),
    websiteUrl: z.string().optional().nullable(),
    googleRating: z.number().optional().nullable(),
    reviewCount: z.number().optional().nullable(),
    websiteQuality: z.string().optional().nullable(),
    socialMediaWeak: z.boolean().optional().nullable(),
    decisionMaker: z.string().optional().nullable(),
    nextFollowUpDate: z.string().datetime().optional().nullable(),
    leadScore: z.number().min(1).max(10).optional().nullable(),
});

const updateCompanySchema = createCompanySchema.partial();

// Get all companies
router.get(
    '/',
    asyncHandler(async (req: Request, res: Response) => {
        const { portfolioId, status } = req.query;

        const where: any = {};

        if (portfolioId) {
            where.portfolioId = portfolioId as string;
        }

        if (status) {
            where.status = status as string;
        }

        const companies = await prisma.company.findMany({
            where,
            include: {
                serviceStatus: true,
            },
            orderBy: { createdAt: 'desc' },
        });

        res.json({
            status: 'success',
            data: { companies },
        });
    })
);

// Get company by ID
router.get(
    '/:id',
    asyncHandler(async (req: Request, res: Response) => {
        const company = await prisma.company.findUnique({
            where: { id: req.params.id },
            include: {
                serviceStatus: true,
            },
        });

        if (!company) {
            throw new AppError('Company not found', 404);
        }

        res.json({
            status: 'success',
            data: { company },
        });
    })
);

// Create company
router.post(
    '/',
    asyncHandler(async (req: Request, res: Response) => {
        const data = createCompanySchema.parse(req.body);

        const company = await prisma.company.create({
            data: {
                name: data.name,
                industry: data.industry,
                portfolioId: data.portfolioId,
                primaryPhone: data.primaryPhone,
                primaryEmail: data.primaryEmail,
                notes: data.notes,
                status: data.status || 'NEW',
                city: data.city,
                websiteUrl: data.websiteUrl,
                googleRating: data.googleRating,
                reviewCount: data.reviewCount,
                websiteQuality: data.websiteQuality,
                socialMediaWeak: data.socialMediaWeak,
                decisionMaker: data.decisionMaker,
                nextFollowUpDate: data.nextFollowUpDate ? new Date(data.nextFollowUpDate) : undefined,
                leadScore: data.leadScore,
                serviceStatus: {
                    create: {
                        hasWebsite: data.hasWebsite ?? false,
                        hasSEO: data.hasSEO ?? false,
                        hasSocialAds: data.hasSocialAds ?? false,
                        hasOrganicSocial: data.hasOrganicSocial ?? false,
                        hasAutomations: data.hasAutomations ?? false,
                    },
                },
            },
            include: {
                serviceStatus: true,
            },
        });

        res.status(201).json({
            status: 'success',
            data: { company },
        });
    })
);

// Update company
router.put(
    '/:id',
    asyncHandler(async (req: Request, res: Response) => {
        const data = updateCompanySchema.parse(req.body);

        // Separate service status fields from company fields
        const { hasWebsite, hasSEO, hasSocialAds, hasOrganicSocial, hasAutomations, ...companyData } = data;

        // Update company basic info
        const company = await prisma.company.update({
            where: { id: req.params.id },
            data: {
                ...companyData,
                updatedAt: new Date(),
            },
            include: {
                serviceStatus: true,
            },
        });

        // Update service status if any service fields were provided
        if (hasWebsite !== undefined || hasSEO !== undefined || hasSocialAds !== undefined ||
            hasOrganicSocial !== undefined || hasAutomations !== undefined) {

            const serviceStatusData: any = {};
            if (hasWebsite !== undefined) serviceStatusData.hasWebsite = hasWebsite;
            if (hasSEO !== undefined) serviceStatusData.hasSEO = hasSEO;
            if (hasSocialAds !== undefined) serviceStatusData.hasSocialAds = hasSocialAds;
            if (hasOrganicSocial !== undefined) serviceStatusData.hasOrganicSocial = hasOrganicSocial;
            if (hasAutomations !== undefined) serviceStatusData.hasAutomations = hasAutomations;

            if (company.serviceStatus) {
                // Update existing service status
                await prisma.serviceStatus.update({
                    where: { companyId: company.id },
                    data: serviceStatusData,
                });
            } else {
                // Create service status if it doesn't exist
                await prisma.serviceStatus.create({
                    data: {
                        companyId: company.id,
                        ...serviceStatusData,
                    },
                });
            }
        }

        // Fetch updated company with service status
        const updatedCompany = await prisma.company.findUnique({
            where: { id: req.params.id },
            include: {
                serviceStatus: true,
            },
        });

        res.json({
            status: 'success',
            data: { company: updatedCompany },
        });
    })
);

// Delete company
router.delete(
    '/:id',
    asyncHandler(async (req: Request, res: Response) => {
        await prisma.company.delete({
            where: { id: req.params.id },
        });

        res.status(204).send();
    })
);

// Get service gaps for a company
router.get(
    '/:id/service-gaps',
    asyncHandler(async (req: Request, res: Response) => {
        const company = await prisma.company.findUnique({
            where: { id: req.params.id },
            include: {
                serviceStatus: true,
            },
        });

        if (!company) {
            throw new AppError('Company not found', 404);
        }

        const gaps = [];
        const services = company.serviceStatus;

        if (!services) {
            // If no service status exists, all services are gaps
            gaps.push('WEBSITE', 'SEO', 'SOCIAL_ADS', 'ORGANIC_SOCIAL', 'AUTOMATIONS');
        } else {
            if (!services.hasWebsite) gaps.push('WEBSITE');
            if (!services.hasSEO) gaps.push('SEO');
            if (!services.hasSocialAds) gaps.push('SOCIAL_ADS');
            if (!services.hasOrganicSocial) gaps.push('ORGANIC_SOCIAL');
            if (!services.hasAutomations) gaps.push('AUTOMATIONS');
        }

        res.json({
            status: 'success',
            data: { gaps },
        });
    })
);

export default router;
