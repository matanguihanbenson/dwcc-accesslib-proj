# WARP.md

This file provides guidance to WARP (warp.dev) when working with code in this repository.

Project: DWCC AccessLib — Next.js 15 (App Router) + TypeScript + Prisma (MySQL)

1) Common commands

- Install dependencies
```bash path=null start=null
npm install
```

- Start development server (Turbopack)
```bash path=null start=null
npm run dev
# URL: http://localhost:3000
```

- Lint all or a single file
```bash path=null start=null
npm run lint
# Single file
npx eslint components/Button.tsx
```

- Build and run in production
```bash path=null start=null
npm run build
npm start
```

- Prisma (database) workflows
```bash path=null start=null
# Generate Prisma Client after schema changes
npx prisma generate

# Apply schema to dev DB (no migration files)
npx prisma db push

# Create and apply a named migration for development
npx prisma migrate dev --name <migration_name>

# Apply pending migrations in production	npx prisma migrate deploy

# Inspect/edit data in a GUI
npx prisma studio
```

- Seed data
```bash path=null start=null
# Direct seed script used in this repo
node tests/seed.js

# If Prisma seeding is configured in package.json/prisma, this will also work:
# npx prisma db seed
```

- Run tests (script-based)
```bash path=null start=null
# Run a single test
node tests/test-db-connection.js

# Other examples
node tests/test-api-endpoints.js
node tests/test-borrowing-transactions.js
```

2) High-level architecture

- Runtime and framework
  - Next.js 15 with the App Router (app/) using TypeScript (strict) and Tailwind CSS.
  - Security/perf hardening in next.config.ts: output:'standalone', remove console in production (except errors), image optimization, and strict headers.

- API layer (app/api)
  - REST-style route handlers under app/api/**/* map closely to domain areas: users, library-users, books, borrowing-transactions, lockers, entry-logs, system-settings, dashboard, etc.
  - Authentication endpoints via NextAuth in app/api/auth/[...nextauth]/route.ts with supporting logic in lib/auth.ts.
  - Middleware-based protection in middleware.ts; most handlers validate session/role, then delegate business logic to services.

- Service layer (lib/services)
  - Core business logic is implemented in services, not in route handlers.
  - BaseService provides shared patterns (CRUD helpers, error formatting, optional transactions). Domain services extend this base:
    - auth.service.ts, user.service.ts, book.service.ts, locker.service.ts, entry.service.ts, notification.service.ts, audit.service.ts
  - Services return a consistent result envelope (success/data/error fields) to keep API responses uniform and error handling centralized.

- Data layer (Prisma, prisma/)
  - prisma/schema.prisma defines MySQL models for Users, UserAccounts, Books (+ categories/sections), BookTransactions, Lockers (+ transactions), EntryLogs, AuditLogs, NotificationLogs, ReportLogs, and system configs.
  - lib/prisma.ts provides a singleton PrismaClient with different logging for dev vs prod.
  - Migrations live under prisma/migrations; use migrate dev for iterative work, migrate deploy in production.

- Cross-cutting utilities (lib/*)
  - errors.ts (AppError and typed error helpers), logger.ts, constants.ts, validations.ts (schemas), cache.ts, export.ts, performance middleware/helpers, auth-middleware.ts (API guards), roles.ts, utils.ts.
  - React hooks for client features in lib/hooks/* (e.g., useApi, useNotifications, useDebounce).
  - Path alias @/* is configured in tsconfig.json.

- UI composition
  - Components live under components/ with organization by concern (ui, layout, dashboard, forms, charts, modals, etc.). Prefer server components by default and opt into 'use client' where necessary.
  - Tailwind is configured via tailwind.config.js and postcss.config.mjs.

- Representative request flow
  - Client/UI → fetch to /app/api/... → route handler validates and authorizes → delegates to lib/services/... → database via Prisma → uniform JSON response from service result.

3) Notes derived from README.md

- Prereqs: Node.js 18+, MySQL/MariaDB. Ensure required environment variables are set (at minimum DATABASE_URL, NEXTAUTH_SECRET, NEXTAUTH_URL, and JWT-related secrets) before running.
- Database lifecycle: generate → dev push or dev migration → deploy in production. Run seed script when you need initial data.
- Production: npm run build then npm start, with NODE_ENV=production and database migrations applied.

4) Additional pointers for future Warp runs

- Tests are ad-hoc Node scripts under tests/ rather than a unit test framework. Use node tests/<file>.js to run a single test.
- When changing the Prisma schema, re-run npx prisma generate so TypeScript types update across services and API routes.
- Path alias @/* is available; prefer it for absolute imports within the repo.
