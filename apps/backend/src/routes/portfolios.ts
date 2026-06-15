import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { asyncHandler, AppError } from '../middleware/errorHandler';
import { prisma } from '../lib/prisma';

const router = Router();

// Validation schemas
const createPortfolioSchema = z.object({
    name: z.string().min(2),
    description: z.string().optional(),
});

const updatePortfolioSchema = createPortfolioSchema.partial();

// Get all portfolios for a user
router.get(
    '/',
    asyncHandler(async (req: Request, res: Response) => {
        const { userId } = req.query;

        const where: any = {};
        if (userId) {
            where.userId = userId as string;
        }

        const portfolios = await prisma.portfolio.findMany({
            where,
            include: {
                _count: {
                    select: { companies: true },
                },
            },
            orderBy: { createdAt: 'desc' },
        });

        res.json({
            status: 'success',
            data: { portfolios },
        });
    })
);

// Get portfolio by ID
router.get(
    '/:id',
    asyncHandler(async (req: Request, res: Response) => {
        const portfolio = await prisma.portfolio.findUnique({
            where: { id: req.params.id },
            include: {
                _count: {
                    select: { companies: true },
                },
            },
        });

        if (!portfolio) {
            throw new AppError('Portfolio not found', 404);
        }

        res.json({
            status: 'success',
            data: { portfolio },
        });
    })
);

// Create portfolio
router.post(
    '/',
    asyncHandler(async (req: Request, res: Response) => {
        const { name, description } = req.body;

        if (!req.user) {
            throw new AppError('Not authenticated', 401);
        }

        const portfolio = await prisma.portfolio.create({
            data: {
                name,
                description: description || '',
                userId: req.user.userId,
            },
        });

        res.status(201).json({
            status: 'success',
            data: { portfolio },
        });
    })
);

// Update portfolio
router.put(
    '/:id',
    asyncHandler(async (req: Request, res: Response) => {
        const data = updatePortfolioSchema.parse(req.body);

        const portfolio = await prisma.portfolio.update({
            where: { id: req.params.id },
            data: {
                ...data,
                updatedAt: new Date(),
            },
        });

        res.json({
            status: 'success',
            data: { portfolio },
        });
    })
);

// Delete portfolio
router.delete(
    '/:id',
    asyncHandler(async (req: Request, res: Response) => {
        await prisma.portfolio.delete({
            where: { id: req.params.id },
        });

        res.status(204).send();
    })
);

export default router;
