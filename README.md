# Contact Manager Pro

Modern full-stack CRM application for managing cold calling prospects with automated email campaigns.

## Tech Stack

- **Frontend**: React 18 + TypeScript + Vite + Tailwind CSS
- **Backend**: Cloudflare Workers + Hono + TypeScript + Drizzle
- **Database**: Cloudflare D1 (SQLite)
- **Monorepo**: Turborepo + pnpm

## Project Structure

```
contact-manager-pro/
├── apps/
│   ├── frontend/     # React application
│   └── backend/      # Cloudflare Worker API
├── packages/
│   └── shared/       # Shared types and utilities
└── turbo.json
```

## Getting Started

### Prerequisites

- Node.js >= 22.12.0

### Installation

```bash
# Backend: creates a local D1 database and serves http://localhost:3000
cd apps/backend
npm install --workspaces=false
cp .dev.vars.example .dev.vars
npm run dev

# Frontend, in a second terminal
cd apps/frontend
npm install --workspaces=false
npm run dev
```

See [DEVELOPMENT.md](DEVELOPMENT.md) for database changes and deployment.

### Development

- Frontend: http://localhost:5173
- Backend API: http://localhost:3000

## Features

- Portfolio & Company Management
- Service Status Tracking (5 services)
- Automated Email Campaigns (6-stage funnel)
- Analytics Dashboard
- Multi-user Authentication

## License

Private - All Rights Reserved
