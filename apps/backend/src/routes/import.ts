import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { asyncHandler, AppError } from '../middleware/errorHandler';
import { prisma } from '../lib/prisma';

const router = Router();

// Validation schema for bulk import
const bulkImportSchema = z.object({
    portfolioId: z.string(),
    companies: z.array(z.object({
        name: z.string().min(1, 'Company name is required'),
        industry: z.string().min(1, 'Industry is required'),
        primaryPhone: z.string().optional().default(''),
        primaryEmail: z.string().email('Invalid email format').optional().nullable().or(z.literal('')),
        status: z.enum(['NEW', 'HOT_LEAD', 'FOLLOW_UP', 'COLD']).optional(),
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

// Bulk import companies
router.post(
    '/bulk-import',
    asyncHandler(async (req: Request, res: Response) => {
        const { portfolioId, companies } = bulkImportSchema.parse(req.body);

        // Fallback logic to guarantee a valid portfolioId
        let validPortfolioId = portfolioId;
        const existingPortfolio = await prisma.portfolio.findUnique({ where: { id: portfolioId } });
        
        if (!existingPortfolio) {
            let defaultPortfolio = await prisma.portfolio.findFirst();
            if (!defaultPortfolio) {
                let firstUser = await prisma.user.findFirst();
                if (!firstUser) {
                    firstUser = await prisma.user.create({
                        data: {
                            email: `admin_${Date.now()}@example.com`,
                            password: 'dummy_password',
                            name: 'Admin User',
                            // Omit role to use the default and avoid enum type errors
                        }
                    });
                }
                defaultPortfolio = await prisma.portfolio.create({
                    data: {
                        name: 'Default Portfolio',
                        description: 'Created automatically for imports',
                        userId: firstUser.id,
                    }
                });
            }
            validPortfolioId = defaultPortfolio.id;
        }

        const results = {
            success: [] as any[],
            errors: [] as any[],
        };

        // Process each company
        for (let index = 0; index < companies.length; index++) {
            const company = companies[index];
            try {
                const newCompany = await prisma.company.create({
                    data: {
                        name: company.name,
                        industry: company.industry,
                        primaryPhone: company.primaryPhone,
                        primaryEmail: company.primaryEmail || '',
                        portfolioId: validPortfolioId,
                        status: company.status || 'NEW',
                        notes: company.notes,
                        city: company.city,
                        websiteUrl: company.websiteUrl,
                        googleRating: company.googleRating,
                        reviewCount: company.reviewCount,
                        websiteQuality: company.websiteQuality,
                        socialMediaWeak: company.socialMediaWeak,
                        decisionMaker: company.decisionMaker,
                        leadScore: company.leadScore,
                        nextFollowUpDate: company.nextFollowUpDate ? new Date(company.nextFollowUpDate) : undefined,
                        lastContactDate: company.lastContactDate ? new Date(company.lastContactDate) : undefined,
                        serviceStatus: {
                            create: {
                                hasWebsite: company.serviceStatus?.hasWebsite ?? false,
                                hasSEO: company.serviceStatus?.hasSEO ?? false,
                                hasSocialAds: company.serviceStatus?.hasSocialAds ?? false,
                                hasOrganicSocial: company.serviceStatus?.hasOrganicSocial ?? false,
                                hasAutomations: company.serviceStatus?.hasAutomations ?? false,
                            },
                        },
                    },
                });

                results.success.push({
                    row: index + 1,
                    company: newCompany,
                });
            } catch (error: any) {
                results.errors.push({
                    row: index + 1,
                    error: error.message,
                    data: company,
                });
            }
        }

        res.status(201).json({
            status: 'success',
            data: {
                imported: results.success.length,
                failed: results.errors.length,
                results,
            },
        });
    })
);

// Download CSV template
router.get(
    '/import-template',
    asyncHandler(async (req: Request, res: Response) => {
        const template = `Company Name,Industry,Primary Phone,Primary Email,Status,City,Decision Maker,Google Rating,Review Count,Website Quality,Social Media Weak,Website URL,Lead Score,Next Follow Up Date,Last Contact Date,Notes,Website,SEO,Social Ads,Organic Social,Automations
Acme Corporation,Technology,(555) 123-4567,contact@acme.com,NEW,New York,John Doe,4.5,120,Good,No,https://acme.com,80,2026-06-10,2026-06-01,Met at tech conference,Yes,No,No,No,No
Global Healthcare Inc,Healthcare,(555) 234-5678,info@globalhc.com,HOT_LEAD,Boston,Jane Smith,4.8,50,Excellent,Yes,https://globalhc.com,95,2026-06-12,2026-06-05,Interested in SEO package,Yes,Yes,No,Yes,No
Manufacturing Co,Manufacturing,(555) 345-6789,sales@mfgco.com,FOLLOW_UP,Chicago,Mike Johnson,3.9,20,Poor,Yes,https://mfgco.com,40,2026-06-15,2026-05-20,Needs website development,No,No,No,No,No`;

        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', 'attachment; filename=companies_import_template.csv');
        res.send(template);
    })
);

export default router;
