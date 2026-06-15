import express, { Express, Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { errorHandler } from './middleware/errorHandler';
import { authMiddleware } from './middleware/auth';
import authRoutes from './routes/auth';
import companyRoutes from './routes/companies';
import campaignRoutes from './routes/campaigns';
import analyticsRoutes from './routes/analytics';
import importRoutes from './routes/import';
import portfolioRoutes from './routes/portfolios';
import teamMembersRoutes from './routes/teamMembers';
import prisma from './lib/prisma';

// Load environment variables
dotenv.config();

const app: Express = express();
const port = process.env.PORT || 3000;

// Middleware
app.use(cors({
    origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
    credentials: true
}));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Request logging in development
if (process.env.NODE_ENV === 'development') {
    app.use((req, res, next) => {
        console.log(`${req.method} ${req.path}`);
        next();
    });
}

// Health check endpoint
app.get('/health', async (req: Request, res: Response) => {
    try {
        // Test database connection
        await prisma.$queryRaw`SELECT 1`;

        res.json({
            status: 'ok',
            timestamp: new Date().toISOString(),
            service: 'Contact Manager API',
            database: 'connected'
        });
    } catch (error) {
        res.status(503).json({
            status: 'error',
            timestamp: new Date().toISOString(),
            service: 'Contact Manager API',
            database: 'disconnected'
        });
    }
});

// Auth routes (public)
app.use('/api/auth', authRoutes);

// Protected routes
app.use('/api/companies', authMiddleware, companyRoutes);
app.use('/api/campaigns', authMiddleware, campaignRoutes);
app.use('/api/analytics', authMiddleware, analyticsRoutes);
app.use('/api/import', authMiddleware, importRoutes);
app.use('/api/portfolios', authMiddleware, portfolioRoutes);
app.use('/api/companies/:companyId/team-members', authMiddleware, teamMembersRoutes);

// API info endpoint
app.get('/api', (req: Request, res: Response) => {
    res.json({
        message: 'Contact Manager Pro API',
        version: '1.0.0',
        endpoints: {
            health: '/health',
            auth: {
                register: 'POST /api/auth/register',
                login: 'POST /api/auth/login',
                me: 'GET /api/auth/me (requires auth)'
            },
            api: '/api',
            docs: '/api-docs'
        }
    });
});

// 404 handler
app.use((req: Request, res: Response) => {
    res.status(404).json({
        status: 'error',
        message: 'Route not found'
    });
});

// Error handling middleware (must be last)
app.use(errorHandler);

// Graceful shutdown
process.on('SIGTERM', async () => {
    console.log('SIGTERM received, closing server...');
    await prisma.$disconnect();
    process.exit(0);
});

// Start server
app.listen(port, () => {
    console.log(`⚡️ Server is running on http://localhost:${port}`);
    console.log(`📊 Health check: http://localhost:${port}/health`);
    console.log(`🚀 API: http://localhost:${port}/api`);
    console.log(`🗄️  Database: ${process.env.DATABASE_URL?.split('@')[1]?.split('?')[0] || 'Not configured'}`);
});

export default app;
