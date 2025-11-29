# Authentication Migration Guide

## Overview

This guide helps migrate pages from the old auth checking pattern to the new centralized `useAuth` hook system.

## Pages to Migrate

Found 33 pages with old auth checking pattern:

### High Priority (Staff Management)
- `app/admin-accounts/page.tsx`
- `app/staff-accounts/page.tsx`
- `app/library-users/add/page.tsx`
- `app/library-users/[id]/page.tsx`
- `app/library-users/[id]/edit/page.tsx`

### Medium Priority (Book Management)
- `app/books/page.tsx`
- `app/books/add/page.tsx`
- `app/books/borrow/page.tsx`
- `app/books/return/page.tsx`
- `app/books/[id]/page.tsx`
- `app/books/[id]/edit/page.tsx`

### Low Priority (Categories/Sections)
- `app/books/categories/**`
- `app/books/sections/**`
- `app/departments/**`
- `app/programs/**`

### Other
- `app/activity-logs/page.tsx`
- `app/borrowing-transactions/page.tsx`
- `app/user-penalties/page.tsx`
- `app/overdue/page.tsx`
- `app/users/**`
- `app/entry-monitoring/logs/page.tsx`

## Migration Pattern

### Old Pattern (to Remove)

```typescript
'use client'

import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'

export default function MyPage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const [authReady, setAuthReady] = useState(false)

  useEffect(() => {
    const checkAuth = async () => {
      if (status === 'loading') {
        return
      }

      if (status === 'authenticated' && session?.user) {
        if (!['STAFF', 'ADMIN'].includes(session.user.role)) {
          console.warn('Access denied: User does not have appropriate privileges')
          router.push('/dashboard')
          return
        }
        console.log('NextAuth session ready')
        setAuthReady(true)
      } else {
        try {
          const response = await fetch('/api/users/profile', {
            credentials: 'include',
            headers: {
              'Content-Type': 'application/json',
            },
          })
          
          if (response.ok) {
            const userData = await response.json()
            if (!['STAFF', 'ADMIN'].includes(userData.role)) {
              console.warn('Access denied')
              router.push('/dashboard')
              return
            }
            console.log('JWT token authentication ready')
            setAuthReady(true)
          } else {
            console.warn('No valid authentication found, redirecting to login')
            router.push('/login')
            return
          }
        } catch (error) {
          console.warn('Auth check failed, redirecting to login:', error)
          router.push('/login')
          return
        }
      }
    }

    checkAuth()
  }, [session, status, router])

  if (!authReady) {
    return <LoadingScreen />
  }

  return (
    <div>
      {/* Page content */}
    </div>
  )
}
```

### New Pattern (Recommended)

```typescript
'use client'

import { useProtectedPage } from '@/lib/hooks'
import { UserRole } from '@/types'
import { LoadingScreen } from '@/components/ui'

export default function MyPage() {
  const { isLoading } = useProtectedPage([UserRole.STAFF, UserRole.ADMIN])

  if (isLoading) {
    return <LoadingScreen />
  }

  return (
    <div>
      {/* Page content */}
    </div>
  )
}
```

### Alternative: No Custom Hook (Simplest)

For most pages, you don't even need the hook - middleware and ConditionalLayout handle everything:

```typescript
'use client'

export default function MyPage() {
  // No auth logic needed!
  // Middleware ensures only authenticated users with correct roles reach here
  // ConditionalLayout handles the layout
  
  return (
    <div>
      {/* Page content */}
    </div>
  )
}
```

Just ensure the route is defined in `lib/auth-middleware.ts`:
```typescript
const protectedRoutes: RoutePermission[] = [
  { path: '/my-page', roles: [UserRole.STAFF, UserRole.ADMIN] },
  // ...
]
```

## Migration Steps

### Step 1: Choose Migration Approach

**Option A: Remove All Auth Checks** (Recommended for most pages)
- Remove `useSession`, `useRouter`, `useEffect`, and `authReady` state
- Remove the `checkAuth` function
- Ensure route is in middleware's `protectedRoutes`
- Let middleware + ConditionalLayout handle everything

**Option B: Use `useProtectedPage` Hook** (For pages needing auth state)
- Replace custom auth logic with `useProtectedPage([...roles])`
- Keep loading state check
- Use returned values (`isAuthenticated`, `userRole`, etc.) if needed

### Step 2: Update Imports

Remove:
```typescript
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
```

Add (if using Option B):
```typescript
import { useProtectedPage } from '@/lib/hooks'
import { UserRole } from '@/types'
```

### Step 3: Remove Old Code

Delete:
- `const { data: session, status } = useSession()`
- `const router = useRouter()`
- `const [authReady, setAuthReady] = useState(false)`
- The entire `useEffect` with `checkAuth` function

### Step 4: Add New Code (Option B only)

```typescript
const { isLoading } = useProtectedPage([UserRole.STAFF, UserRole.ADMIN])

if (isLoading) {
  return <LoadingScreen />
}
```

### Step 5: Update Middleware (if needed)

Ensure the route is in `lib/auth-middleware.ts`:
```typescript
const protectedRoutes: RoutePermission[] = [
  // ... existing routes
  { path: '/your-route', roles: [UserRole.STAFF, UserRole.ADMIN] },
]
```

### Step 6: Test

- [ ] Login with correct role - should access page
- [ ] Login with wrong role - should redirect to dashboard
- [ ] Access without login - should redirect to login
- [ ] Refresh page - should stay on page if authorized
- [ ] Check console for errors/warnings

## Example: Migrating Books Page

### Before (`app/books/page.tsx`)

```typescript
export default function BooksPage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const [authReady, setAuthReady] = useState(false)
  // ... other state

  useEffect(() => {
    const checkAuth = async () => {
      if (status === 'loading') return
      if (status === 'authenticated' && session?.user) {
        if (!['STAFF', 'ADMIN'].includes(session.user.role)) {
          router.push('/dashboard')
          return
        }
        setAuthReady(true)
      } else {
        // ... complex fallback auth logic
      }
    }
    checkAuth()
  }, [session, status, router])

  if (!authReady) {
    return <LoadingScreen />
  }

  return (
    <div>
      {/* Books page content */}
    </div>
  )
}
```

### After (Simple - Option A)

```typescript
export default function BooksPage() {
  // No auth logic - middleware handles it!
  // ... other state

  return (
    <div>
      {/* Books page content */}
    </div>
  )
}
```

Ensure in `lib/auth-middleware.ts`:
```typescript
{ path: '/books', roles: [UserRole.ADMIN, UserRole.STAFF] },
```

### After (With Hook - Option B)

```typescript
export default function BooksPage() {
  const { isLoading } = useProtectedPage([UserRole.ADMIN, UserRole.STAFF])
  // ... other state

  if (isLoading) {
    return <LoadingScreen />
  }

  return (
    <div>
      {/* Books page content */}
    </div>
  )
}
```

## When to Use Each Approach

### Option A: No Auth Checks (Recommended)
**Use when:**
- Page just needs access control
- Don't need auth state in component
- Want simplest code

**Benefits:**
- Cleanest code
- No client-side auth checks
- Fastest page load

### Option B: useProtectedPage Hook
**Use when:**
- Need to display user info (name, role)
- Need auth state for conditional rendering
- Want explicit loading state

**Benefits:**
- Access to session data
- Type-safe role checking
- Consistent auth pattern

## Common Issues

### Issue: "Page is accessible without auth"

**Cause**: Route not in middleware's `protectedRoutes`

**Fix**: Add to `lib/auth-middleware.ts`:
```typescript
{ path: '/your-route', roles: [...roles] },
```

### Issue: "Still seeing loading flicker"

**Cause**: Component doing unnecessary auth checks

**Fix**: Remove custom auth logic, use Option A

### Issue: "Need user info in component"

**Solution**: Use `useSession` hook directly:
```typescript
const { data: session } = useSession()
// session.user.name, session.user.role, etc.
```

No need for custom auth checks - middleware already verified auth.

## Rollout Strategy

### Phase 1: High-Impact Pages (Week 1)
- Login page ✅ (Done)
- Home page ✅ (Done)
- Dashboard
- Admin accounts
- Staff accounts

### Phase 2: Core Features (Week 2)
- Books management
- Entry monitoring
- User management

### Phase 3: Supporting Pages (Week 3-4)
- Categories/Sections
- Departments/Programs
- Reports
- Activity logs

## Testing Checklist

For each migrated page:

- [ ] Page loads without console errors
- [ ] Authenticated user with correct role can access
- [ ] Authenticated user with wrong role is redirected
- [ ] Unauthenticated user is redirected to login
- [ ] No infinite redirect loops
- [ ] No loading state flickering
- [ ] Browser back/forward works correctly
- [ ] Page refresh maintains access
- [ ] Logout redirects correctly

## Benefits After Migration

✅ **Simpler code** - Less boilerplate
✅ **Better performance** - No redundant auth checks
✅ **Consistent UX** - Unified loading states
✅ **Easier maintenance** - Centralized auth logic
✅ **Fewer bugs** - No custom auth race conditions
✅ **Type safety** - TypeScript support throughout

## Support

If you encounter issues during migration:
1. Check the route is in middleware's `protectedRoutes`
2. Verify role requirements match
3. Check browser console for errors
4. Review `docs/auth-system-refactor.md` for architecture details
5. Test with different user roles

