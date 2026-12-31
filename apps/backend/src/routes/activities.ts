import { and, desc, eq, getTableColumns } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import { activities, ACTIVITY_TYPES, companies, users } from '../db/schema';
import { readJson } from '../lib/request';
import { AppError } from '../middleware/errorHandler';
import type { AppEnv } from '../types';

// Mounted at /api/companies/:companyId/activities
const router = new Hono<AppEnv>();

const activitySchema = z.object({
    type: z.enum(ACTIVITY_TYPES),
    notes: z.string().trim().max(5000).optional().nullable(),
    scheduledAt: z.string().datetime().optional().nullable(),
});

// Latest calls and appointments first
router.get('/', async (c) => {
    const companyId = c.req.param('companyId' as never) as string;

    const rows = await c.get('db')
        .select({ ...getTableColumns(activities), userName: users.name })
        .from(activities)
        .leftJoin(users, eq(users.id, activities.userId))
        .where(eq(activities.companyId, companyId))
        .orderBy(desc(activities.createdAt))
        .limit(100);

    return c.json({ status: 'success', data: { activities: rows } });
});

router.post('/', async (c) => {
    const companyId = c.req.param('companyId' as never) as string;
    const { type, notes, scheduledAt } = activitySchema.parse(await readJson(c));
    const db = c.get('db');

    const [company] = await db.select({ id: companies.id }).from(companies).where(eq(companies.id, companyId));
    if (!company) throw new AppError('Company not found', 404);

    const [activity] = await db
        .insert(activities)
        .values({
            companyId,
            userId: c.get('user').userId,
            type,
            notes: notes || null,
            scheduledAt: type === 'APPOINTMENT' && scheduledAt ? new Date(scheduledAt) : null,
        })
        .returning();

    return c.json({ status: 'success', data: { activity } }, 201);
});

router.delete('/:activityId', async (c) => {
    const companyId = c.req.param('companyId' as never) as string;

    const [deleted] = await c.get('db')
        .delete(activities)
        .where(and(eq(activities.id, c.req.param('activityId')), eq(activities.companyId, companyId)))
        .returning({ id: activities.id });
    if (!deleted) throw new AppError('Entry not found', 404);

    return c.body(null, 204);
});

export default router;
