# Development Workflow Guide

## Quick Start

### Option 1: Local Development (Current Setup)
```bash
# Terminal 1 - Frontend
cd apps/frontend
npm run dev

# Terminal 2 - Backend
cd apps/backend
npm run dev
```

### Option 2: Docker Development
```bash
# Start PostgreSQL only
docker-compose up postgres -d

# Run backend and frontend locally
cd apps/backend
npm run prisma:migrate
npm run dev

cd apps/frontend
npm run dev
```

### Option 3: Full Docker Stack
```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f backend

# Stop all services
docker-compose down
```

## Database Management

### Migrations
```bash
# Create new migration
cd apps/backend
npm run prisma:migrate

# Reset database
npx prisma migrate reset

# View database
npm run prisma:studio
```

### Docker Database
```bash
# Access PostgreSQL CLI
docker exec -it contact-manager-db psql -U postgres -d contact_manager

# Backup database
docker exec contact-manager-db pg_dump -U postgres contact_manager > backup.sql

# Restore database
docker exec -i contact-manager-db psql -U postgres contact_manager < backup.sql
```

## Troubleshooting

### Port Already in Use
```bash
# Find process on port 3000
netstat -ano | findstr :3000

# Kill process (Windows)
taskkill /PID <PID> /F
```

### Clear Docker Volumes
```bash
docker-compose down -v
docker-compose up -d
```

### Rebuild Docker Images
```bash
docker-compose build --no-cache
docker-compose up -d
```

## Environment Variables

### Backend (.env)
- `DATABASE_URL`: PostgreSQL connection string
- `JWT_SECRET`: Secret for JWT tokens
- `PORT`: Server port (default: 3000)
- `CORS_ORIGIN`: Frontend URL

### Frontend (.env)
- `VITE_API_URL`: Backend API URL (default: http://localhost:3000)

## Testing

### Health Checks
```bash
# Backend health
curl http://localhost:3000/health

# Database connection
curl http://localhost:3000/health | jq '.database'
```

### Frontend
Open http://localhost:5173 in browser

## Production Build

### Backend
```bash
cd apps/backend
npm run build
npm start
```

### Frontend
```bash
cd apps/frontend
npm run build
npm run preview
```

### Docker Production
```bash
docker-compose -f docker-compose.prod.yml up -d
```
