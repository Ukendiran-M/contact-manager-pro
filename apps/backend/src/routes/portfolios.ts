import { count, desc, eq, getTableColumns } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import { companies, portfolios } from '../db/schema';
import { readJson } from '../lib/request';
import { AppError } from '../middleware/errorHandler';
import type { AppEnv } from '../types';

const router = new Hono<AppEnv>();

// Validation schemas
const createPortfolioSchema = z.object({
    name: z.string().trim().min(1, 'Required'),
    description: z.string().optional(),
});

const updatePortfolioSchema = createPortfolioSchema.partial();

const selectWithCount = (db: AppEnv['Variables']['db']) =>
    db
        .select({ ...getTableColumns(portfolios), _count: { companies: count(companies.id) } })
        .from(portfolios)
        .leftJoin(companies, eq(companies.portfolioId, portfolios.id))
        .groupBy(portfolios.id)
        .$dynamic();

// Get all portfolios, optionally for one user
router.get('/', async (c) => {
    const userId = c.req.query('userId');

    const rows = await selectWithCount(c.get('db'))
        .where(userId ? eq(portfolios.userId, userId) : undefined)
        .orderBy(desc(portfolios.createdAt));

    return c.json({ status: 'success', data: { portfolios: rows } });
});

// Get portfolio by ID
router.get('/:id', async (c) => {
    const [portfolio] = await selectWithCount(c.get('db')).where(eq(portfolios.id, c.req.param('id')));

    if (!portfolio) {
        throw new AppError('Portfolio not found', 404);
    }

    return c.json({ status: 'success', data: { portfolio } });
});

// Create portfolio
router.post('/', async (c) => {
    const { name, description } = createPortfolioSchema.parse(await readJson(c));

    const [portfolio] = await c.get('db')
        .insert(portfolios)
        .values({ name, description: description || '', userId: c.get('user').userId })
        .returning();

    return c.json({ status: 'success', data: { portfolio } }, 201);
});

// Update portfolio
router.put('/:id', async (c) => {
    const data = updatePortfolioSchema.parse(await readJson(c));

    const [portfolio] = await c.get('db')
        .update(portfolios)
        .set({ ...data, updatedAt: new Date() })
        .where(eq(portfolios.id, c.req.param('id')))
        .returning();

    if (!portfolio) {
        throw new AppError('Portfolio not found', 404);
    }

    return c.json({ status: 'success', data: { portfolio } });
});

// Delete portfolio (its companies are removed by ON DELETE CASCADE)
router.delete('/:id', async (c) => {
    const [deleted] = await c.get('db')
        .delete(portfolios)
        .where(eq(portfolios.id, c.req.param('id')))
        .returning({ id: portfolios.id });

    if (!deleted) {
        throw new AppError('Portfolio not found', 404);
    }

    return c.body(null, 204);
});

export default router;
