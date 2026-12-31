import { and, count, eq, gte, sql, type AnyColumn } from 'drizzle-orm';
import { Hono } from 'hono';
import { companies, emails, users } from '../db/schema';
import { readJson } from '../lib/request';
import type { AppEnv } from '../types';

const router = new Hono<AppEnv>();

const DAY_MS = 24 * 60 * 60 * 1000;

const parseDays = (value: string | undefined): number => {
    const days = parseInt(value ?? '7', 10);
    return Number.isNaN(days) ? 7 : Math.min(Math.max(days, 1), 365);
};

const random = (range: number, min: number) => Math.floor(Math.random() * range) + min;

// Get analytics summary
router.get('/summary', async (c) => {
    const startDate = new Date(Date.now() - parseDays(c.req.query('days')) * DAY_MS);
    const db = c.get('db');

    const [[{ companiesAdded }], [{ emailsSent }]] = await db.batch([
        db.select({ companiesAdded: count() }).from(companies).where(gte(companies.createdAt, startDate)),
        db.select({ emailsSent: count() }).from(emails).where(and(eq(emails.status, 'SENT'), gte(emails.sentAt, startDate))),
    ]);

    // Mock data for calls and appointments (would come from a separate tracking system)
    const callsMade = random(50, 20);
    const appointmentsBooked = random(10, 3);

    return c.json({
        status: 'success',
        data: {
            totals: { appointmentsBooked, callsMade, emailsSent, companiesAdded },
            rates: {
                // Mock open and click rates
                emailOpenRate: emailsSent > 0 ? 65 : 0,
                emailClickRate: emailsSent > 0 ? 25 : 0,
                appointmentRate: Number(((appointmentsBooked / callsMade) * 100).toFixed(1)),
            },
        },
    });
});

// Get daily analytics, one entry per UTC calendar day ending today
router.get('/daily', async (c) => {
    const days = parseDays(c.req.query('days'));
    const today = Math.floor(Date.now() / DAY_MS);
    const firstDay = today - days + 1;
    const startDate = new Date(firstDay * DAY_MS);
    const db = c.get('db');

    // One grouped query per table instead of two queries per day
    const dayOf = (column: AnyColumn) => sql<number>`${column} / ${sql.raw(String(DAY_MS))}`;
    const [companyRows, emailRows] = await db.batch([
        db.select({ day: dayOf(companies.createdAt), total: count() })
            .from(companies)
            .where(gte(companies.createdAt, startDate))
            .groupBy(dayOf(companies.createdAt)),
        db.select({ day: dayOf(emails.sentAt), total: count() })
            .from(emails)
            .where(and(eq(emails.status, 'SENT'), gte(emails.sentAt, startDate)))
            .groupBy(dayOf(emails.sentAt)),
    ]);
    const companiesByDay = new Map(companyRows.map((row) => [row.day, row.total]));
    const emailsByDay = new Map(emailRows.map((row) => [row.day, row.total]));

    const analytics = Array.from({ length: days }, (_, i) => {
        const day = firstDay + i;
        return {
            date: new Date(day * DAY_MS).toISOString().slice(0, 10),
            companiesAdded: companiesByDay.get(day) ?? 0,
            emailsSent: emailsByDay.get(day) ?? 0,
            callsMade: random(15, 5),
            appointmentsBooked: random(3, 1),
        };
    });

    return c.json({ status: 'success', data: { analytics } });
});

// Record appointment (acknowledged only: there is no Appointment table yet)
router.post('/appointment', async (c) => {
    const { companyId, notes } = (await readJson(c)) as Record<string, unknown>;
    return c.json({ status: 'success', data: { message: 'Appointment recorded', companyId, notes } }, 201);
});

// Record call (acknowledged only: there is no Call table yet)
router.post('/call', async (c) => {
    const { companyId, duration, notes } = (await readJson(c)) as Record<string, unknown>;
    return c.json({ status: 'success', data: { message: 'Call recorded', companyId, duration, notes } });
});

// Get leaderboard (mock figures for each user)
router.get('/leaderboard', async (c) => {
    const rows = await c.get('db').select({ userId: users.id, name: users.name }).from(users);

    const leaderboard = rows
        .map((user) => ({
            ...user,
            companiesAdded: random(50, 10),
            callsMade: random(100, 50),
            appointmentsBooked: random(20, 5),
        }))
        .sort((a, b) => b.appointmentsBooked - a.appointmentsBooked);

    return c.json({ status: 'success', data: { leaderboard } });
});

export default router;
