import type { Context } from 'hono';
import { AppError } from '../middleware/errorHandler';

export const readJson = async (c: Context): Promise<unknown> => {
    const body = await c.req.text();
    if (!body) return {};
    try {
        return JSON.parse(body);
    } catch {
        throw new AppError('Invalid JSON body', 400);
    }
};
