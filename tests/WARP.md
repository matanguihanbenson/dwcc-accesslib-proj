# WARP.md

This file provides guidance to WARP (warp.dev) when working with code in this repository.

## Project Overview

**DWCC AccessLib** is a comprehensive Library Management System for Divine Word College of Calapan. It manages library user access via RFID, book borrowing/returning, locker assignments, entry/exit logging, overdue tracking with penalties, and provides administrative dashboards with reporting capabilities.

**Tech Stack:**
- Next.js 15 (App Router)
- TypeScript (strict mode)
- Prisma ORM with MySQL (localhost:3307)
- NextAuth.js for authentication
- Tailwind CSS + shadcn/ui components
- Recharts for data visualization
- SweetAlert2 for notifications

## Build, Development & Testing Commands

### Development
```bash
# Start development server with Turbopack (faster builds)
npm run dev

# Access at http://localhost:3000
```

### Linting & Code Quality
```bash
# Run ESLint (includes TypeScript and Next.js rules)
npm run lint
```

### Database Operations
```bash
# Generate Prisma Client after schema changes
npx prisma generate

# Push schema changes to database (development)
npx prisma db push

# Create and run migrations (production)
npx prisma migrate dev
npx prisma migrate deploy

# Open Prisma Studio (GUI database browser)
npx prisma studio

# Seed database with initial data
npx prisma db seed
```

### Production Build
```bash
# Build for production (creates standalone output)
npm run build

# Start production server
npm start
```

## Architecture & Code Organization

### Service Layer Pattern

The codebase follows a **clean architecture** with a dedicated service layer in `lib/services/`:

- **Base Service** (`base.service.ts`): Abstract class with reusable CRUD operations, pagination, error handling, and transaction management
- **Domain Services**: Each extend `BaseService` and implement business logic
  - `user.service.ts` - User and UserAccount management
  - `book.service.ts` - Book inventory and transactions
  - `locker.service.ts` - Locker assignment and tracking
  - `entry.service.ts` - Entry/exit logging
  - `auth.service.ts` - Authentication logic
  - `audit.service.ts` - Audit trail logging
  - `notification.service.ts` - Email notifications

**Key Pattern:** All service methods return `ServiceResult<T>` type which provides consistent success/error handling:
```typescript
{
  success: boolean,
  data?: T,
  error?: string,
  code?: string,
  message?: string
}
```

### Authentication & Authorization

- **NextAuth.js** configuration in `lib/auth.ts`
- **Role-based access control (RBAC)** with 4 roles:
  - `SUPER_ADMIN` - System administration, all permissions
  - `ADMIN` - Library administration, reporting, user management
  - `STAFF` - Daily operations (entry logging, book transactions)
  - `USER` - Browse books, view personal transactions
- **User types** (different from roles): `STUDENT`, `EMPLOYEE`, `ALUMNI`, `GUEST`
- Middleware in `middleware.ts` handles route protection
- Auth helpers in `lib/auth-middleware.ts` for API route protection

### Database Layer

- **Prisma ORM** client singleton in `lib/prisma.ts`
- Development mode: logs queries, info, warnings, and errors
- Production mode: logs only errors
- Connection pooling and auto-disconnect on process exit
- All database models are strongly typed via Prisma schema

**Key Models:**
- `User` - Library user profiles (students, employees, alumni, guests)
- `UserAccount` - Login credentials, roles, session management
- `Book` + `BookCategory` + `BookSection` - Inventory management
- `BookTransaction` - Borrowing records with penalties
- `Locker` + `LockerTransaction` - Locker assignments
- `EntryLog` - RFID entry/exit tracking
- `AuditLog` - Security and activity logging
- `NotificationLog` - Email notification tracking
- `ReportLog` - Generated reports metadata

### API Route Structure

Next.js API routes in `app/api/` follow RESTful conventions:

```
/api/
├── auth/                    # NextAuth endpoints
├── users/                   # User account management
├── library-users/           # Library user profiles
├── books/                   # Book inventory
│   └── [id]/borrow         # Borrow specific book
├── borrowing-transactions/  # Book transaction management
│   └── [id]/return         # Return book
├── entry-logs/             # Entry/exit logging
├── lockers/                # Locker management
└── ...
```

**Standard Patterns:**
- Use service layer for business logic (don't put logic in API routes)
- Validate inputs with schemas from `lib/validations.ts`
- Check authentication/authorization via `getServerSession(authOptions)`
- Return consistent JSON responses
- Handle errors with try-catch and use `AppError` from `lib/errors.ts`

### Error Handling

Centralized error handling in `lib/errors.ts`:
- `AppError` - Base application error class
- `AuthenticationError`, `AuthorizationError` - Auth-specific
- `ValidationError` - Input validation failures
- `DatabaseError` - Prisma operation failures
- `AccountLockedError` - Too many login attempts

All services use `handleError()` and `handleSuccess()` methods from `BaseService` for consistent error formatting.

### Utility Libraries

**Core Utilities** in `lib/`:
- `utils.ts` - Pagination, search query building, data formatting
- `validations.ts` - Zod schemas for input validation
- `logger.ts` - Structured logging (development vs production)
- `constants.ts` - Shared constants and enums
- `config.ts` - Environment configuration management
- `cache.ts` - Client-side caching utilities
- `export.ts` - Excel/PDF export functionality
- `performance.ts` - Performance monitoring helpers

## Component Architecture

**Component Structure** in `components/`:
```
components/
├── ui/              # Reusable base components (buttons, inputs, modals)
├── layout/          # App shell (navbar, sidebar, footer)
├── dashboard/       # Dashboard-specific widgets
├── forms/           # Form components for various entities
├── modals/          # Modal dialogs for CRUD operations
├── charts/          # Chart components (using Recharts)
├── auth/            # Authentication-related components
├── common/          # Shared utility components
├── providers/       # React context providers
└── ...
```

**Guidelines:**
- Use TypeScript functional components with explicit prop types
- Prefer server components by default (use `'use client'` only when needed)
- Use custom hooks from `lib/hooks/` for shared stateful logic
- Import UI primitives from `components/ui/` (shadcn/ui pattern)
- Use Tailwind CSS for styling (avoid inline styles)

## Key Development Practices

### TypeScript Patterns

- Strict mode enabled - no implicit any
- Use Prisma-generated types for database entities
- Custom types in `types/` directory for domain models
- Use `@/` path alias for imports (configured in `tsconfig.json`)

### Data Fetching

- **Server Components**: Direct database queries via Prisma
- **Client Components**: Use SWR for data fetching with automatic revalidation
  ```typescript
  import useSWR from 'swr'
  const { data, error, mutate } = useSWR('/api/books', fetcher)
  ```
- Use `revalidatePath()` or `revalidateTag()` after mutations to refresh data

### Form Handling

- Client-side validation with Zod schemas
- Server-side validation in API routes (never trust client)
- Use React Hook Form or native form handling
- Show validation errors inline
- Disable submit button during submission

### Pagination

- All list endpoints support pagination via query params: `?page=1&limit=10`
- Service layer provides `paginate()` and `paginateOptimized()` helpers
- Returns standardized pagination response with `items`, `total`, `page`, `limit`, `totalPages`

### Security Considerations

- All API routes check authentication via `getServerSession()`
- Role-based authorization checks before sensitive operations
- Input validation on both client and server
- SQL injection protection via Prisma (parameterized queries)
- XSS protection via React's automatic escaping
- CSRF protection via NextAuth
- Security headers configured in `next.config.ts`

### Audit Logging

- Log all authentication events (login, logout, failed attempts)
- Log all administrative actions (create, update, delete operations)
- Use `AuditService.log()` for consistent audit entries
- Audit logs include: user, action, timestamp, IP, user agent, details

### Performance Optimization

- Database queries use appropriate indexes (defined in Prisma schema)
- Parallel queries with `Promise.all()` where possible
- Use `select` instead of `include` when only specific fields needed
- Implement cursor-based pagination for large datasets
- Static generation for public pages where appropriate
- API route caching headers configured in `next.config.ts`

## Testing & Debugging

### Test Files

Test scripts in root directory (for manual testing):
- `test-db-connection.js` - Verify database connectivity
- `test-api-endpoints.js` - API route smoke tests
- `test-entry-behavior.js` - Entry logging business logic
- `test-borrowing-transactions.js` - Book transaction flows
- `test-departments-data.js` - Department/program data validation

Run with: `node <test-file>.js`

### Debugging

**Environment Variables:**
- Set `DEBUG_QUERIES=true` to log all Prisma queries in development
- Check `.env` for database connection and secrets
- Never commit `.env` file

**Prisma Studio:**
```bash
npx prisma studio
```
Opens GUI at http://localhost:5555 for browsing/editing database records.

**Console Logging:**
- Production builds remove console.log (except console.error) via Next.js compiler
- Use `logger` from `lib/logger.ts` for structured logging

## Common Development Workflows

### Adding a New Feature

1. **Update Prisma schema** if database changes needed (`prisma/schema.prisma`)
2. Run `npx prisma generate` and `npx prisma db push`
3. **Create/update service** in `lib/services/`
4. **Add API route** in `app/api/`
5. **Create UI components** in `components/`
6. **Add page** in `app/` directory
7. **Update types** in `types/` if new domain models

### Modifying Database Schema

1. Edit `prisma/schema.prisma`
2. Run `npx prisma generate` to update Prisma Client types
3. For production: `npx prisma migrate dev --name <migration_name>`
4. For development: `npx prisma db push` (faster, no migration files)
5. Update affected services and API routes
6. Update TypeScript types if needed

### Adding a New API Endpoint

1. Create route handler in `app/api/<endpoint>/route.ts`
2. Import appropriate service from `lib/services/`
3. Add authentication check: `const session = await getServerSession(authOptions)`
4. Add authorization check based on `session.user.role`
5. Validate request body/params using schemas from `lib/validations.ts`
6. Call service method and return JSON response
7. Handle errors with try-catch

### Environment Configuration

Required environment variables in `.env`:
```env
# Database (MySQL on localhost)
DATABASE_URL="mysql://root:@localhost:3307/accesslib"

# Authentication
JWT_SECRET="<generate-secure-random-string>"
NEXTAUTH_SECRET="<generate-secure-random-string>"
NEXTAUTH_URL="http://localhost:3000"

# Optional
NODE_ENV="development"
DEBUG_QUERIES="true"
```

Generate secrets: `openssl rand -base64 32`

## Deployment Considerations

- Uses `output: 'standalone'` in `next.config.ts` for optimized Docker deployment
- Run database migrations before deployment: `npx prisma migrate deploy`
- Set `NODE_ENV=production` in production environment
- Ensure all required environment variables are set
- Configure production database connection string
- Set secure JWT and NextAuth secrets (different from development)
- Enable SSL/TLS for database connections in production

## Known Patterns & Conventions

- **File naming**: Use kebab-case for files (`user-service.ts`), PascalCase for components (`UserForm.tsx`)
- **Database enums**: Defined in Prisma schema, imported as types
- **Soft deletes**: Most entities have `archived_at` field instead of hard deletion
- **Timestamps**: Use `@default(now())` and `@updatedAt` in Prisma models
- **Error messages**: User-friendly messages on client, detailed logs on server
- **Status tracking**: Entities have status enums (`ACTIVE`, `INACTIVE`, `PENDING`, etc.)
- **Transactions**: Use `prisma.$transaction()` via `BaseService.executeTransaction()` for multi-step operations
- **RFID integration**: Entry logs and locker assignments support RFID code lookup

## Important Notes

- This is a **commission project** for Divine Word College of Calapan
- Real-time features use SWR with polling intervals (not WebSockets)
- Email notifications configured but implementation may vary per deployment
- Book penalty calculations are automated based on overdue days
- Locker due times are tracked with minute precision (timestamps, not dates)
- Currently configured for MySQL on localhost:3307 (can be changed to PostgreSQL if needed)
