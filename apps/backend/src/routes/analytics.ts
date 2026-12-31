import { count, eq, inArray, isNotNull, or, sql, type SQL } from 'drizzle-orm';
import { Hono } from 'hono';
import { activities, companies, emailCampaigns, emails } from '../db/schema';
import type { AppEnv } from '../types';

const router = new Hono<AppEnv>();

const DAY_MS = 24 * 60 * 60 * 1000;

const parseDays = (value: string | undefined): number => {
    const days = parseInt(value ?? '7', 10);
    return Number.isNaN(days) ? 7 : Math.min(Math.max(days, 1), 365);
};

const parseTime = (value: string | undefined): number | undefined => {
    const time = Number(value);
    return value && Number.isInteger(time) && time > 0 ? time : undefined;
};

/** Counts the rows that match a condition. db.batch() drops columns with the same name, so each needs its own. */
const countIf = (name: string, condition: SQL) => sql<number>`coalesce(sum(${condition}), 0)`.as(name);

const percentage = (part: number, whole: number) =>
    whole > 0 ? Math.min(Number(((part / whole) * 100).toFixed(1)), 100) : 0;

// Get analytics summary. The browser sends `from` and `today` (epoch milliseconds),
// because only it knows when the day starts in the user's time zone.
router.get('/summary', async (c) => {
    const now = Date.now();
    const from = parseTime(c.req.query('from')) ?? now - parseDays(c.req.query('days')) * DAY_MS;
    const today = parseTime(c.req.query('today')) ?? now - (now % DAY_MS);
    const db = c.get('db');

    const [[company], activityRows, [email], [{ contacted }]] = await db.batch([
        db.select({
            total: count(),
            clients: countIf('clients', sql`${companies.status} = 'CLOSED'`),
            period: countIf('period', sql`${companies.createdAt} >= ${from}`),
            today: countIf('today', sql`${companies.createdAt} >= ${today}`),
        }).from(companies),
        db.select({
            type: activities.type,
            period: countIf('period', sql`${activities.createdAt} >= ${from}`),
            today: countIf('today', sql`${activities.createdAt} >= ${today}`),
        }).from(activities).groupBy(activities.type),
        db.select({
            period: countIf('period', sql`${emails.sentAt} >= ${from}`),
            today: countIf('today', sql`${emails.sentAt} >= ${today}`),
        }).from(emails).where(eq(emails.status, 'SENT')),
        // Companies that were ever called, booked, emailed or imported with a contact date
        db.select({ contacted: count() }).from(companies).where(or(
            isNotNull(companies.lastContactDate),
            inArray(companies.id, db.select({ id: activities.companyId }).from(activities)),
            inArray(companies.id, db
                .select({ id: emailCampaigns.companyId })
                .from(emailCampaigns)
                .innerJoin(emails, eq(emails.campaignId, emailCampaigns.id))
                .where(eq(emails.status, 'SENT'))),
        )),
    ]);

    const none = { period: 0, today: 0 };
    const calls = activityRows.find((row) => row.type === 'CALL') ?? none;
    const appointments = activityRows.find((row) => row.type === 'APPOINTMENT') ?? none;
    const totalsFor = (range: 'period' | 'today') => ({
        appointmentsBooked: appointments[range],
        callsMade: calls[range],
        emailsSent: email[range],
        companiesAdded: company[range],
    });

    return c.json({
        status: 'success',
        data: {
            totals: totalsFor('period'),
            today: totalsFor('today'),
            companies: { total: company.total, contacted, clients: company.clients },
            rates: {
                appointmentRate: percentage(appointments.period, calls.period),
                contactedRate: percentage(contacted, company.total),
                clientRate: percentage(company.clients, company.total),
            },
        },
    });
});

export default router;
