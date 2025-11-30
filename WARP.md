# WARP.md

This file provides guidance to WARP (warp.dev) when working with code in this repository.

## Project Overview & Tech Stack

DWCC AccessLib is a Next.js 15 (App Router) library management system for Divine Word College of Calapan. It manages RFID-based entry, book borrowing and returns, locker assignments, overdue tracking with penalties, and admin dashboards with reporting.

**Core technologies**
- Next.js 15 (App Router) with TypeScript (strict) and React 19
- Tailwind CSS + shadcn-style UI components, Recharts for data visualization
- Prisma ORM with MySQL / MariaDB
- NextAuth.js for authentication and session management

For a feature- and entity-level overview, see `README.md` and the more detailed guides in `docs/WARP.md` and `tests/WARP.md`.

## Core Commands

### Install & Initial Setup
- Install dependencies:
  ```bash
  npm install
  ```
- Create local env file (variables documented in `README.md` and `tests/WARP.md`):
  ```bash
  cp .env.example .env.local
  ```
- Initialize database (development):
  ```bash
  npx prisma generate
  npx prisma db push
  npx prisma db seed
  ```

### Development
- Run dev server with Turbopack (Next.js App Router):
  ```bash
  npm run dev
  ```
  Served at `http://localhost:3000` by default.

### Linting
- Run ESLint (Next + TypeScript rules):
  ```bash
  npm run lint
  ```

### Build & Production Run
- Build optimized production bundle:
  ```bash
  npm run build
  ```
- Start production server (uses `next start` and `next.config.ts` optimizations):
  ```bash
  npm start
  ```

### Database & Prisma Utilities
- Generate Prisma Client after schema changes:
  ```bash
  npx prisma generate
  ```
- Apply schema changes to dev database:
  ```bash
  npx prisma db push
  ```
- Create and apply a named migration (for environments that track migrations):
  ```bash
  npx prisma migrate dev --name <migration_name>
  ```
- Deploy migrations in production:
  ```bash
  npx prisma migrate deploy
  ```
- Reset database and re-apply all migrations (destructive):
  ```bash
  npx prisma migrate reset
  ```
- Open Prisma Studio (GUI DB browser):
  ```bash
  npx prisma studio
  ```

## Tests & Diagnostics

There is no Jest/Vitest test runner; instead, the repo provides Node-based test and diagnostic scripts in `tests/` and `scripts/`.

- Run a single test script (example):
  ```bash
  node tests/test-db-connection.js
  ```
- Example API smoke test script:
  ```bash
  node scripts/test-api-endpoint.js
  ```

See `tests/WARP.md` for the current list of helper scripts and additional testing/debugging notes (e.g., `DEBUG_QUERIES` for Prisma query logging).

## High-Level Architecture

### Application Layout (Next.js App Router)
- The main Next.js app lives in `app/` using the App Router. Feature areas (e.g. dashboard, authentication) each have their own subdirectories under `app/`.
- API routes are implemented under `app/api/**` and follow REST-style resource folders (e.g. users, library-users, books, borrowing-transactions, entry-logs, lockers). Route handlers are thin and delegate business logic to the service layer.
- `middleware.ts` enforces authentication/authorization at the edge, protecting routes based on session and role.

### Service Layer & Business Logic
- Core business logic is centralized in `lib/services/` using a service-layer pattern:
  - A shared `BaseService` implements reusable CRUD helpers, pagination, error handling, and transaction helpers.
  - Domain services (user, book, locker, entry, auth, audit, notification, etc.) extend `BaseService` and encapsulate specific workflows such as borrowing/returning books, locker assignment, RFID entry logging, penalty calculation, and audit logging.
- Service methods return a consistent `ServiceResult<T>` shape (success flag, data payload, and standardized error fields), which API routes and UI code consume for uniform handling.
- Chart-related aggregation and transformation lives in `services/chartService.ts`, which adapts domain-level statistics into datasets suitable for Recharts.

### Authentication, Authorization & Sessions
- NextAuth.js (configured in `lib/auth.ts`) provides primary authentication and session management.
- Role-based access control (RBAC) is implemented with roles such as `SUPER_ADMIN`, `ADMIN`, `STAFF`, and `USER` plus separate user types (student, employee, alumni, guest).
- Server components and API routes obtain the session via `getServerSession(authOptions)`; client components use session hooks or a shared auth context from `lib`/`components`.
- Middleware and navigation configuration centralize which roles have access to which routes; server-side checks are used for security-sensitive operations, with UI components reading the same role configuration to show/hide navigation items.

### Database Layer & Schema
- Prisma is configured in `lib/prisma.ts` as a singleton client; logging behavior differs between development and production to avoid noisy logs in prod.
- The Prisma schema models users, accounts, books and categories/sections, book transactions with penalties, lockers and locker transactions, RFID-based entry logs, audit logs, notification logs, and report logs.
- The schema uses enums for statuses (e.g. roles, activation states, transaction states), decimal fields for monetary values (penalties/fines), soft-delete timestamps where appropriate, and indexes on foreign keys and frequently queried fields for performance.

### UI Components & Data Fetching
- React components are organized under `components/` (layout shell, reusable UI, domain-specific widgets, forms, modals, charts, auth-related components, context providers).
- Server components are preferred for pages that can render entirely from server-side data (often querying Prisma directly);
  client components are used where interactivity is required (forms, charts, dynamic tables) and opt in via `'use client'`.
- Data fetching for client components commonly uses SWR or similar patterns; mutations trigger cache invalidation or Next.js revalidation to keep dashboards in sync.
- Chart components consume data pre-shaped by the chart service utilities so that Recharts components stay presentation-focused.

### Utilities, Types & Configuration
- Shared utilities live in `lib/` (validation schemas, error types, logging helpers, pagination helpers, export utilities, performance helpers, configuration helpers, etc.), keeping repetitive concerns out of services and components.
- Domain and cross-cutting TypeScript types live in `types/`; Prisma-generated types are used wherever possible for DB entities to keep type information in sync with the schema.
- The `@/*` path alias (configured in `tsconfig.json`) allows importing from the project root without long relative paths.
- `next.config.ts` configures standalone output for deployment, security headers (frame options, XSS, content type, referrer policy), sensible caching for static assets and API responses, and compiler settings to strip non-error `console` calls in production.

## Existing WARP Guides & Suggested Improvements

There are additional WARP-specific guides in this repo:
- `docs/WARP.md` – focuses on a concise project and architecture overview (auth, RBAC, database models, service layer, and navigation/role guard patterns).
- `tests/WARP.md` – focuses on testing, diagnostics, and a much more detailed explanation of services, utilities, workflows, and environment configuration.

**Suggested improvements to existing WARP files**
- Treat this root `WARP.md` as the canonical entry point for Warp agents and keep `docs/WARP.md` and `tests/WARP.md` as deeper reference docs; add links from those files back to the root file.
- Deduplicate overlapping content (e.g., command listings, high-level architecture descriptions) between the three files so that each focuses on a distinct layer: root overview, detailed architecture, and testing/workflows.
- Ensure paths and locations mentioned in `tests/WARP.md` (such as where test scripts live) stay in sync with the actual directory layout as the project evolves.
