# PostgreSQL Setup Guide

## Option 1: Docker (Recommended)

If you have Docker installed:

```bash
# Start PostgreSQL container
docker-compose up -d

# Check if running
docker ps

# View logs
docker-compose logs postgres
```

## Option 2: Local PostgreSQL Installation

### Windows Installation

1. **Download PostgreSQL 16**
   - Visit: https://www.postgresql.org/download/windows/
   - Download the installer
   - Run the installer

2. **Installation Steps**
   - Choose installation directory
   - Select components (PostgreSQL Server, pgAdmin, Command Line Tools)
   - Set password for postgres user: `postgres`
   - Port: `5432`
   - Locale: Default

3. **Create Database**
   ```bash
   # Open Command Prompt or PowerShell
   psql -U postgres
   
   # In psql prompt:
   CREATE DATABASE contact_manager;
   \q
   ```

### Verify Connection

```bash
# Test connection
psql -U postgres -d contact_manager

# Should show:
# contact_manager=#
```

## Option 3: Cloud Database (Free Tier)

### Neon.tech (Recommended for Development)

1. Visit https://neon.tech
2. Sign up for free account
3. Create new project: "contact-manager"
4. Copy connection string
5. Update `.env` file:
   ```
   DATABASE_URL="postgresql://user:password@ep-xxx.neon.tech/contact_manager?sslmode=require"
   ```

### Supabase

1. Visit https://supabase.com
2. Create new project
3. Get connection string from Settings > Database
4. Update `.env` file

## Next Steps After Database Setup

```bash
# Navigate to backend
cd apps/backend

# Generate Prisma Client
pnpm prisma generate

# Run migrations
pnpm prisma migrate dev --name init

# Open Prisma Studio (Database GUI)
pnpm prisma studio
```

## Troubleshooting

### Connection Refused
- Check if PostgreSQL is running
- Verify port 5432 is not blocked
- Check credentials in `.env`

### Migration Errors
- Ensure database exists
- Check DATABASE_URL format
- Try: `pnpm prisma migrate reset`

### Permission Errors
- Grant user permissions:
  ```sql
  GRANT ALL PRIVILEGES ON DATABASE contact_manager TO postgres;
  ```
