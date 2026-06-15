# Contact Manager Pro

Modern full-stack CRM application for managing cold calling prospects with automated email campaigns.

## Tech Stack

- **Frontend**: React 18 + TypeScript + Vite + Tailwind CSS
- **Backend**: Node.js + Express + TypeScript + Prisma
- **Database**: PostgreSQL
- **Monorepo**: Turborepo + pnpm

## Project Structure

```
contact-manager-pro/
├── apps/
│   ├── frontend/     # React application
│   └── backend/      # Express API
├── packages/
│   └── shared/       # Shared types and utilities
└── turbo.json
```

## Getting Started

### Prerequisites

- Node.js >= 20.0.0
- pnpm >= 8.0.0
- PostgreSQL 16

### Installation

```bash
# Install dependencies
pnpm install

# Setup environment variables
cp apps/backend/.env.example apps/backend/.env

# Run database migrations
cd apps/backend
pnpm prisma migrate dev

# Start development servers
pnpm dev
```

### Development

- Frontend: http://localhost:5173
- Backend API: http://localhost:3000
- API Docs: http://localhost:3000/api-docs

## Features

- Portfolio & Company Management
- Service Status Tracking (5 services)
- Automated Email Campaigns (6-stage funnel)
- Analytics Dashboard
- Multi-user Authentication

## License

Private - All Rights Reserved
