// Copies the data in the old Supabase Postgres database to a D1-ready SQL file.
// Only runs SELECTs against Supabase. See "Moving the data" in DEVELOPMENT.md.
import { mkdirSync, writeFileSync } from 'node:fs';
import pg from 'pg';

const OUTPUT = '.data/supabase-export.sql';

// Parents before children, so foreign keys hold while the file is imported
const TABLES = {
    User: ['id', 'email', 'password', 'name', 'role', 'createdAt', 'updatedAt'],
    Portfolio: ['id', 'name', 'description', 'userId', 'createdAt', 'updatedAt'],
    Company: [
        'id', 'name', 'industry', 'portfolioId', 'primaryPhone', 'primaryEmail', 'notes', 'status', 'lastContactDate',
        'createdAt', 'updatedAt', 'city', 'decisionMaker', 'googleRating', 'leadScore', 'nextFollowUpDate',
        'reviewCount', 'socialMediaWeak', 'websiteQuality', 'websiteUrl',
    ],
    ServiceStatus: [
        'id', 'companyId', 'hasWebsite', 'hasSEO', 'hasSocialAds', 'hasOrganicSocial', 'hasAutomations',
        'createdAt', 'updatedAt',
    ],
    TeamMember: ['id', 'companyId', 'name', 'role', 'email', 'phone', 'createdAt', 'updatedAt'],
    EmailCampaign: [
        'id', 'companyId', 'serviceType', 'currentStage', 'nextScheduledAt', 'isActive', 'createdAt', 'updatedAt',
    ],
    Email: [
        'id', 'campaignId', 'stage', 'subject', 'body', 'sentAt', 'openedAt', 'clickedAt', 'status', 'createdAt',
    ],
    Analytics: ['id', 'date', 'appointmentsBooked', 'emailsSent', 'emailsOpened', 'emailsClicked', 'callsMade'],
};

// Prisma stores UTC in `timestamp` columns, which pg would otherwise read as local time
pg.types.setTypeParser(pg.types.builtins.TIMESTAMP, (value) => new Date(`${value.replace(' ', 'T')}Z`));
pg.types.setTypeParser(pg.types.builtins.DATE, (value) => value);

const toLiteral = (value) => {
    if (value === null) return 'NULL';
    if (typeof value === 'number') return String(value);
    if (typeof value === 'boolean') return value ? '1' : '0';
    if (value instanceof Date) return String(value.getTime());
    if (typeof value === 'string') return `'${value.replaceAll("'", "''")}'`;
    throw new Error(`Unsupported value of type ${typeof value}`);
};

const quote = (names) => names.map((name) => `"${name}"`).join(', ');

const databaseUrl = process.env.SUPABASE_DB_URL;
if (!databaseUrl || !/^postgres(ql)?:\/\//.test(databaseUrl)) {
    console.error('Set SUPABASE_DB_URL in apps/backend/.env to a postgresql:// address (see .env.example)');
    process.exit(1);
}

// Prisma-style options such as ?pgbouncer=true or ?sslmode=require are not for pg, and sslmode would override `ssl`
const url = new URL(databaseUrl);
url.search = '';
const isLocal = ['localhost', '127.0.0.1'].includes(url.hostname);
const client = new pg.Client({ connectionString: url.href, ssl: isLocal ? false : { rejectUnauthorized: false } });
await client.connect();

try {
    // One read-only snapshot, so rows written during the export cannot break references
    await client.query('BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');

    const { rows: found } = await client.query(
        `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'`
    );
    const skipped = found.map((row) => row.table_name).filter((name) => !(name in TABLES) && name !== '_prisma_migrations');

    const lines = [];
    const counts = {};
    for (const [table, columns] of Object.entries(TABLES)) {
        const { rows } = await client.query(`SELECT ${quote(columns)} FROM "public"."${table}"`);
        counts[table] = rows.length;
        for (const row of rows) {
            const values = columns.map((column) => toLiteral(row[column])).join(', ');
            lines.push(`INSERT INTO "${table}" (${quote(columns)}) VALUES (${values});`);
        }
    }

    mkdirSync('.data', { recursive: true });
    writeFileSync(OUTPUT, `${lines.join('\n')}\n`);

    console.table(counts);
    console.log(`Wrote ${lines.length} rows to ${OUTPUT}. It contains customer data and password hashes: delete it after importing.`);
    if (skipped.length > 0) {
        console.warn(`Not exported, because the app has no model for them: ${skipped.join(', ')}`);
    }
} finally {
    await client.end();
}
