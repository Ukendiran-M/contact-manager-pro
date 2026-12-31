import { and, asc, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import { companies, teamMembers } from '../db/schema';
import { readJson } from '../lib/request';
import { AppError } from '../middleware/errorHandler';
import type { AppEnv } from '../types';

// Mounted at /api/companies/:companyId/team-members
const router = new Hono<AppEnv>();

const teamMemberSchema = z.object({
    name: z.string().trim().min(1, 'Required'),
    role: z.string().trim().min(1, 'Required'),
    // The form sends an empty string when the email is left blank
    email: z.literal('').transform(() => null).or(z.string().email()).optional().nullable(),
    phone: z.string().optional().nullable(),
});

const updateTeamMemberSchema = teamMemberSchema.partial();

const memberOfCompany = (companyId: string, memberId: string) =>
    and(eq(teamMembers.id, memberId), eq(teamMembers.companyId, companyId));

router.get('/', async (c) => {
    const companyId = c.req.param('companyId' as never) as string;

    const members = await c.get('db')
        .select()
        .from(teamMembers)
        .where(eq(teamMembers.companyId, companyId))
        .orderBy(asc(teamMembers.createdAt));

    return c.json({ status: 'success', data: { members } });
});

router.post('/', async (c) => {
    const companyId = c.req.param('companyId' as never) as string;
    const data = teamMemberSchema.parse(await readJson(c));
    const db = c.get('db');

    const [company] = await db.select({ id: companies.id }).from(companies).where(eq(companies.id, companyId));
    if (!company) throw new AppError('Company not found', 404);

    const [member] = await db.insert(teamMembers).values({ companyId, ...data }).returning();

    return c.json({ status: 'success', data: { member } }, 201);
});

router.put('/:memberId', async (c) => {
    const companyId = c.req.param('companyId' as never) as string;
    const data = updateTeamMemberSchema.parse(await readJson(c));

    const [member] = await c.get('db')
        .update(teamMembers)
        .set({ ...data, updatedAt: new Date() })
        .where(memberOfCompany(companyId, c.req.param('memberId')))
        .returning();
    if (!member) throw new AppError('Team member not found', 404);

    return c.json({ status: 'success', data: { member } });
});

router.delete('/:memberId', async (c) => {
    const companyId = c.req.param('companyId' as never) as string;

    const [deleted] = await c.get('db')
        .delete(teamMembers)
        .where(memberOfCompany(companyId, c.req.param('memberId')))
        .returning({ id: teamMembers.id });
    if (!deleted) throw new AppError('Team member not found', 404);

    return c.body(null, 204);
});

export default router;
