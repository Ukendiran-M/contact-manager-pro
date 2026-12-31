# Development Workflow Guide

The backend is a Cloudflare Worker (`apps/backend`) with a D1 database. Run the
commands below from `apps/backend` unless noted otherwise.

## Local Development

```bash
# Terminal 1 - Backend, on http://localhost:3000
cd apps/backend
cp .dev.vars.example .dev.vars   # first time only
npm run dev

# Terminal 2 - Frontend, on http://localhost:5173
cd apps/frontend
npm run dev
```

`npm run dev` applies pending migrations to a local D1 database stored in
`.wrangler/`. It never touches the production database. To start over with an
empty local database, stop the server and delete `.wrangler/`.

## Database Changes

1. Edit `src/db/schema.ts`.
2. Run `npm run db:generate` and review the new file in `migrations/`.
3. Run `npm run db:migrate:remote`, then `npm run deploy`.

```bash
# Query the local or the production database
npx wrangler d1 execute DB --local --command "SELECT count(*) FROM Company"
npx wrangler d1 execute DB --remote --command "SELECT count(*) FROM Company"

# Back up the production database
npx wrangler d1 export DB --remote --output backup.sql
```

## Logins

Sign-up is closed, because every user can see and edit all companies. Both commands
ask for the details and change the production database; add `-- --local` for the
local one.

```bash
npm run login:add                        # add a login
npm run login:reset                      # set a new password for a login
```

## Deployment

The API runs at https://contact-manager-api.contact-manager-backend.workers.dev.
`npm run deploy` publishes a new version.

`wrangler.jsonc` is pinned to the project's Cloudflare account, so a deploy from
any other account fails. On a new computer, log in with a separate profile, which
leaves other Cloudflare logins on that computer alone:

```bash
npx wrangler auth create digitalpanico     # opens the browser to approve access
npx wrangler auth activate digitalpanico   # uses it in this folder only
npx wrangler whoami                        # check the account before deploying
```

To connect a frontend:

- Add its URL to `CORS_ORIGIN` in `wrangler.jsonc` (comma-separated if there are
  several) and deploy.
- Set `VITE_API_URL` in the frontend's hosting settings to the API's URL and
  redeploy the frontend.

To replace the login secret, which logs everyone out:

```bash
npx wrangler secret put JWT_SECRET         # a long random value
```

## Moving the Data from Supabase

This is a one-time step, run against an empty production database.

```bash
cp .env.example .env                     # then fill in SUPABASE_DB_URL
npm run db:export-supabase               # read-only; prints the row counts
npx wrangler d1 execute DB --remote --file .data/supabase-export.sql
```

Delete `.data/` and `.env` afterwards: they hold customer data, password hashes
and the database password. Users keep their passwords; the old bcrypt hashes are
replaced the first time each user logs in. Everyone has to log in again unless
`JWT_SECRET` is set to the value the old backend used.

## Configuration

| Name | Where | Purpose |
| --- | --- | --- |
| `JWT_SECRET` | `.dev.vars` locally, `wrangler secret` in production | Signs login tokens |
| `JWT_EXPIRES_IN` | `wrangler.jsonc` | Token lifetime, such as `7d` or `12h` |
| `CORS_ORIGIN` | `wrangler.jsonc` | Frontend origins allowed to call the API |
| `ALLOW_REGISTRATION` | `.dev.vars` locally; not set in production | `true` lets anyone create an account. Every user can see and edit all companies, so keep it off in production |
| `VITE_API_URL` | Frontend `.env` or hosting settings | API URL (default: http://localhost:3000) |

## Free Plan Limits

| Limit | Effect |
| --- | --- |
| 10 ms CPU per request | Imports are sent in batches of 100 rows; keep heavy work in SQL |
| 1,000 D1 queries per request | Avoid queries in loops; `db.batch()` counts as one |
| 100 bound parameters per query | Bulk inserts pass rows as one JSON parameter |
| 100,000 requests per day | |
| 5 million rows read, 100,000 written per day | Each imported company writes about 7 rows, counting indexes |
| 500 MB per database | |

## Checks

```bash
npm run build                            # type-check the backend
curl http://localhost:3000/health        # server and database status
npx wrangler tail                        # live production logs
```
