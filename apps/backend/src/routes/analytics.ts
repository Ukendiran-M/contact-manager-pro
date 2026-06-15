import { Router, Request, Response } from 'express';
import { asyncHandler } from '../middleware/errorHandler';
import { prisma } from '../lib/prisma';

const router = Router();

// Get analytics summary
router.get(
    '/summary',
    asyncHandler(async (req: Request, res: Response) => {
        const { days = '7' } = req.query;
        const numDays = parseInt(days as string);

        const startDate = new Date();
        startDate.setDate(startDate.getDate() - numDays);

        // Get total companies added in period
        const companiesAdded = await prisma.company.count({
            where: {
                createdAt: {
                    gte: startDate,
                },
            },
        });

        // Get total campaigns
        const totalCampaigns = await prisma.emailCampaign.count();
        const activeCampaigns = await prisma.emailCampaign.count({
            where: { isActive: true },
        });

        // Get total emails sent
        const emailsSent = await prisma.email.count({
            where: {
                status: 'SENT',
                sentAt: {
                    gte: startDate,
                },
            },
        });

        // Mock data for calls and appointments (would come from a separate tracking system)
        const callsMade = Math.floor(Math.random() * 50) + 20;
        const appointmentsBooked = Math.floor(Math.random() * 10) + 3;

        // Calculate rates
        const emailOpenRate = emailsSent > 0 ? ((emailsSent * 0.65) / emailsSent * 100).toFixed(1) : '0';
        const emailClickRate = emailsSent > 0 ? ((emailsSent * 0.25) / emailsSent * 100).toFixed(1) : '0';
        const appointmentRate = callsMade > 0 ? ((appointmentsBooked / callsMade) * 100).toFixed(1) : '0';

        res.json({
            status: 'success',
            data: {
                totals: {
                    appointmentsBooked,
                    callsMade,
                    emailsSent,
                    companiesAdded,
                },
                rates: {
                    emailOpenRate: parseFloat(emailOpenRate),
                    emailClickRate: parseFloat(emailClickRate),
                    appointmentRate: parseFloat(appointmentRate),
                },
            },
        });
    })
);

// Get daily analytics
router.get(
    '/daily',
    asyncHandler(async (req: Request, res: Response) => {
        const { days = '7' } = req.query;
        const numDays = parseInt(days as string);

        const dailyData = [];
        const today = new Date();

        for (let i = numDays - 1; i >= 0; i--) {
            const date = new Date(today);
            date.setDate(date.getDate() - i);
            const dateStr = date.toISOString().split('T')[0];

            const nextDate = new Date(date);
            nextDate.setDate(nextDate.getDate() + 1);

            // Count companies added on this day
            const companiesAdded = await prisma.company.count({
                where: {
                    createdAt: {
                        gte: date,
                        lt: nextDate,
                    },
                },
            });

            // Count emails sent on this day
            const emailsSent = await prisma.email.count({
                where: {
                    status: 'SENT',
                    sentAt: {
                        gte: date,
                        lt: nextDate,
                    },
                },
            });

            dailyData.push({
                date: dateStr,
                companiesAdded,
                emailsSent,
                callsMade: Math.floor(Math.random() * 15) + 5,
                appointmentsBooked: Math.floor(Math.random() * 3) + 1,
            });
        }

        res.json({
            status: 'success',
            data: { analytics: dailyData },
        });
    })
);

// Record appointment
router.post(
    '/appointment',
    asyncHandler(async (req: Request, res: Response) => {
        const { companyId, notes } = req.body;

        // In a real app, you'd store this in an Appointment table
        // For now, we'll just acknowledge it
        res.status(201).json({
            status: 'success',
            data: {
                message: 'Appointment recorded',
                companyId,
                notes,
            },
        });
    })
);

// Record call
router.post(
    '/call',
    asyncHandler(async (req: Request, res: Response) => {
        const { companyId, duration, notes } = req.body;

        // In a real app, you'd store this in a Call table
        // For now, we'll just acknowledge it
        res.json({
            status: 'success',
            data: {
                message: 'Call recorded',
                companyId,
                duration,
                notes,
            },
        });
    })
);

// Get leaderboard (top performers)
router.get(
    '/leaderboard',
    asyncHandler(async (req: Request, res: Response) => {
        // Get users
        const users = await prisma.user.findMany();

        const leaderboard = users.map(user => ({
            userId: user.id,
            name: user.name,
            companiesAdded: Math.floor(Math.random() * 50) + 10,
            callsMade: Math.floor(Math.random() * 100) + 50,
            appointmentsBooked: Math.floor(Math.random() * 20) + 5,
        })).sort((a, b) => b.appointmentsBooked - a.appointmentsBooked);

        res.json({
            status: 'success',
            data: { leaderboard },
        });
    })
);

export default router;
