import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { asyncHandler, AppError } from '../middleware/errorHandler';
import { prisma } from '../lib/prisma';

const router = Router({ mergeParams: true }); // mergeParams to access :companyId

const teamMemberSchema = z.object({
    name: z.string().min(1),
    role: z.string().min(1),
    email: z.string().email().optional().nullable(),
    phone: z.string().optional().nullable(),
});

const updateTeamMemberSchema = teamMemberSchema.partial();

// GET /api/companies/:companyId/team-members
router.get(
    '/',
    asyncHandler(async (req: Request, res: Response) => {
        const { companyId } = req.params;

        const members = await prisma.teamMember.findMany({
            where: { companyId },
            orderBy: { createdAt: 'asc' },
        });

        res.json({ status: 'success', data: { members } });
    })
);

// POST /api/companies/:companyId/team-members
router.post(
    '/',
    asyncHandler(async (req: Request, res: Response) => {
        const { companyId } = req.params;
        const data = teamMemberSchema.parse(req.body);

        // Verify company exists
        const company = await prisma.company.findUnique({ where: { id: companyId } });
        if (!company) throw new AppError('Company not found', 404);

        const member = await prisma.teamMember.create({
            data: { companyId, ...data },
        });

        res.status(201).json({ status: 'success', data: { member } });
    })
);

// PUT /api/companies/:companyId/team-members/:memberId
router.put(
    '/:memberId',
    asyncHandler(async (req: Request, res: Response) => {
        const { companyId, memberId } = req.params;
        const data = updateTeamMemberSchema.parse(req.body);

        const existing = await prisma.teamMember.findFirst({
            where: { id: memberId, companyId },
        });
        if (!existing) throw new AppError('Team member not found', 404);

        const member = await prisma.teamMember.update({
            where: { id: memberId },
            data,
        });

        res.json({ status: 'success', data: { member } });
    })
);

// DELETE /api/companies/:companyId/team-members/:memberId
router.delete(
    '/:memberId',
    asyncHandler(async (req: Request, res: Response) => {
        const { companyId, memberId } = req.params;

        const existing = await prisma.teamMember.findFirst({
            where: { id: memberId, companyId },
        });
        if (!existing) throw new AppError('Team member not found', 404);

        await prisma.teamMember.delete({ where: { id: memberId } });

        res.status(204).send();
    })
);

export default router;
