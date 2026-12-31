import { drizzle } from 'drizzle-orm/d1';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { authMiddleware } from './middleware/auth';
import { errorHandler } from './middleware/errorHandler';
import activityRoutes from './routes/activities';
import analyticsRoutes from './routes/analytics';
import authRoutes from './routes/auth';
import campaignRoutes from './routes/campaigns';
import companyRoutes from './routes/companies';
import importRoutes from './routes/import';
import portfolioRoutes from './routes/portfolios';
import teamMembersRoutes from './routes/teamMembers';
import type { AppEnv } from './types';

const app = new Hono<AppEnv>({ strict: false });

app.use(
    cors({
        origin: (origin, c) => {
            const allowed = (c.env.CORS_ORIGIN || 'http://localhost:5173').split(',').map((o: string) => o.trim());
            return allowed.includes(origin) ? origin : null;
        },
        allowHeaders: ['Content-Type', 'Authorization'],
        credentials: true,
        maxAge: 86400,
    })
);

app.use(async (c, next) => {
    c.set('db', drizzle(c.env.DB));
    await next();
});

// Health check endpoint
app.get('/health', async (c) => {
    const base = { timestamp: new Date().toISOString(), service: 'Contact Manager API' };
    try {
        await c.env.DB.prepare('SELECT 1').first();
        return c.json({ status: 'ok', ...base, database: 'connected' });
    } catch {
        return c.json({ status: 'error', ...base, database: 'disconnected' }, 503);
    }
});

// API info endpoint
app.get('/api', (c) =>
    c.json({
        message: 'Contact Manager Pro API',
        version: '2.0.0',
        endpoints: {
            health: '/health',
            auth: {
                register: 'POST /api/auth/register (closed unless enabled)',
                login: 'POST /api/auth/login',
                me: 'GET /api/auth/me (requires auth)',
            },
            api: '/api',
        },
    })
);

// Public routes (GET /me checks the token itself)
app.route('/api/auth', authRoutes);

// Protected routes
for (const path of ['companies', 'campaigns', 'analytics', 'import', 'portfolios']) {
    app.use(`/api/${path}/*`, authMiddleware);
}
app.route('/api/companies/:companyId/team-members', teamMembersRoutes);
app.route('/api/companies/:companyId/activities', activityRoutes);
app.route('/api/companies', companyRoutes);
app.route('/api/campaigns', campaignRoutes);
app.route('/api/analytics', analyticsRoutes);
app.route('/api/import', importRoutes);
app.route('/api/portfolios', portfolioRoutes);

app.notFound((c) => c.json({ status: 'error', message: 'Route not found' }, 404));
app.onError(errorHandler);

export default app;
