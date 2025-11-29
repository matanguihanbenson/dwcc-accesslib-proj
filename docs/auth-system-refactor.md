# Authentication & Redirect System Refactor

## Overview

This document describes the refactored authentication and redirect system that eliminates infinite redirect loops and provides graceful loading states.

## Problem Statement

The previous authentication system had several issues:
1. **Infinite redirect loops** - Multiple layers checking auth and redirecting caused endless loops
2. **Loading state glitches** - Page flickering during authentication transitions
3. **Redundant code** - Many pages had duplicate auth checking logic
4. **Race conditions** - Session state changes before redirects completed

## Solution Architecture

### Three-Layer Architecture

The new system uses a coordinated three-layer approach:

```
┌─────────────────────────────────────────────────────────────┐
│ Layer 1: Middleware (Server-side)                           │
│ - Runs before page loads                                    │
│ - Handles redirects at server level                         │
│ - Prevents unauthorized access before rendering             │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│ Layer 2: ConditionalLayout (Client-side)                    │
│ - Manages page layout based on auth state                   │
│ - Shows loading states during transitions                   │
│ - Handles role-based access control                         │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│ Layer 3: useAuth Hook (Reusable)                           │
│ - Centralized auth state management                         │
│ - Optional for pages needing custom auth logic             │
│ - Prevents duplicate auth checks                            │
└─────────────────────────────────────────────────────────────┘
```

## Key Components

### 1. Middleware (`lib/auth-middleware.ts`)

**Purpose**: Server-side authentication and authorization

**Key Features**:
- Runs before page loads (no client-side flickering)
- Handles redirect logic for:
  - Login page (redirects authenticated users to dashboard)
  - Home page (redirects authenticated users to dashboard)
  - Protected pages (redirects unauthenticated users to login)
  - Unauthorized access (redirects to dashboard)
- Prevents redirect loops by checking current path before redirecting

**Public Routes**:
```typescript
const publicRoutes = ['/', '/about', '/contact', '/browse', '/login']
```

**Flow**:
```
Request → Check if public route → Yes → Allow access
                                ↓ No
                        Check authentication
                                ↓
                    Not authenticated → Redirect to /login
                                ↓
                        Authenticated
                                ↓
                    Check role permissions
                                ↓
                Not authorized → Redirect to /dashboard
                                ↓
                        Authorized → Allow access
```

### 2. ConditionalLayout (`components/layout/ConditionalLayout.tsx`)

**Purpose**: Client-side layout management with graceful loading states

**Key Features**:
- Prevents content flashing with `isInitialLoad` state
- Shows loading spinner during auth transitions
- Handles role-based access control for dynamic routes
- Renders appropriate layouts (MainLayout for authenticated, bare for public)

**Loading Strategy**:
```typescript
// Show loading during:
// 1. Session is loading from NextAuth
// 2. Initial page load before middleware processes
if (status === 'loading' || (isInitialLoad && !session)) {
  return <LoadingScreen />
}
```

**Benefits**:
- No flickering between unauthenticated → authenticated states
- Smooth transitions during login/logout
- User-friendly "Redirecting to login..." message when appropriate

### 3. useAuth Hook (`lib/hooks/useAuth.ts`)

**Purpose**: Centralized authentication state management

**Exported Hooks**:

#### `useAuth(options)`
Main auth hook with full control:
```typescript
const { 
  session,           // Session data
  status,            // 'loading' | 'authenticated' | 'unauthenticated'
  isAuthenticated,   // Boolean
  isLoading,         // Boolean
  isAuthorized,      // Boolean (based on requiredRoles)
  userRole          // UserRole | null
} = useAuth({
  requireAuth: true,                    // Redirect if not authenticated
  requiredRoles: [UserRole.ADMIN],     // Required roles
  unauthorizedRedirect: '/dashboard',   // Where to redirect if unauthorized
  unauthenticatedRedirect: '/login'    // Where to redirect if not authenticated
})
```

#### `useProtectedPage(requiredRoles?)`
Simplified hook for protected pages:
```typescript
const { isAuthenticated, isLoading, userRole } = useProtectedPage([UserRole.ADMIN])
```

#### `useHasRole(roles)`
Simple role checking:
```typescript
const isAdmin = useHasRole([UserRole.ADMIN, UserRole.SUPER_ADMIN])
```

### 4. Login Page (`app/login/page.tsx`)

**Refactored to**:
- Remove duplicate redirect logic (middleware handles it)
- Use `window.location.href` for clean page reload after login
- Eliminate race conditions between session update and redirect

**Before**:
```typescript
// Multiple useEffect hooks checking session status
// Complex redirect logic with state management
// Potential for redirect loops
```

**After**:
```typescript
// Simple: Submit login → On success → window.location.href = callbackUrl
// Middleware handles authenticated user redirects
```

### 5. Home Page (`app/page.tsx`)

**Refactored to**:
- Simple redirect logic with loop prevention
- Let middleware handle authenticated user redirects
- Only handle unauthenticated user redirects client-side

### 6. SessionProvider (`components/providers/SessionProvider.tsx`)

**Optimized Configuration**:
```typescript
<NextAuthSessionProvider 
  refetchInterval={10 * 60}           // Check every 10 minutes
  refetchOnWindowFocus={true}         // Refetch on focus (throttled)
  refetchWhenOffline={false}          // Prevent errors when offline
>
```

**Benefits**:
- Reduced unnecessary API calls
- Better performance
- Still maintains security by periodic checks

## Redirect Flow Examples

### Example 1: Unauthenticated User Accessing Protected Page

```
User visits /dashboard
       ↓
Middleware checks: Not authenticated
       ↓
Middleware redirects to /login?callbackUrl=/dashboard
       ↓
ConditionalLayout renders login page (public route)
       ↓
User logs in successfully
       ↓
Login page: window.location.href = '/dashboard'
       ↓
Middleware checks: Authenticated ✓
       ↓
ConditionalLayout renders dashboard with MainLayout
```

### Example 2: Authenticated User Accessing Login Page

```
User visits /login
       ↓
Middleware checks: Authenticated ✓
       ↓
Middleware redirects to /dashboard
       ↓
ConditionalLayout renders dashboard with MainLayout
```

### Example 3: User Without Permissions

```
User (STAFF role) visits /admin-accounts
       ↓
Middleware checks: Authenticated ✓
       ↓
Middleware checks: Has SUPER_ADMIN role? ✗
       ↓
Middleware redirects to /dashboard
       ↓
ConditionalLayout renders dashboard with MainLayout
```

## Prevention of Infinite Redirects

### Key Mechanisms

1. **Middleware Route Checking**:
```typescript
// Never redirect if already on the target
if (pathname === '/dashboard') {
  return NextResponse.next()
}
```

2. **Client-Side Redirect Guards**:
```typescript
const [hasRedirected, setHasRedirected] = useState(false)
if (hasRedirected) return // Prevent multiple redirects
```

3. **Loading State Management**:
```typescript
// Wait for session to finish loading before redirecting
if (status === 'loading') return
```

4. **Single Source of Truth**:
- Middleware handles server-side redirects
- Client-side only handles specific cases (post-login, home page for unauth)
- No overlapping redirect logic

## Loading State Handling

### Graceful Loading Strategy

1. **Initial Page Load**:
   - Show loading spinner
   - Wait for middleware to process
   - Small delay (50ms) to prevent flickering

2. **During Authentication**:
   - Login button shows loading state
   - Full screen loading during redirect
   - Clear messages ("Loading...", "Redirecting...")

3. **Session Transitions**:
   - Track `isInitialLoad` to prevent content flash
   - Only show loading during genuine transitions
   - Use `window.location.href` for clean reloads

### Visual Feedback

```tsx
// Consistent loading component
<div className="min-h-screen bg-gray-50 flex items-center justify-center">
  <div className="text-center">
    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
    <p className="text-gray-600">Loading...</p>
  </div>
</div>
```

## Migration Guide

### For Existing Pages

**Before** (pages with custom auth checks):
```typescript
useEffect(() => {
  if (status === 'loading') return
  
  if (status === 'authenticated' && session?.user) {
    if (!['STAFF', 'ADMIN'].includes(session.user.role)) {
      router.push('/dashboard')
      return
    }
    setAuthReady(true)
  } else {
    router.push('/login')
  }
}, [session, status, router])
```

**After** (use the new hook):
```typescript
const { isLoading } = useProtectedPage([UserRole.STAFF, UserRole.ADMIN])

if (isLoading) {
  return <LoadingScreen />
}

// Page content...
```

### For New Pages

Simply wrap your content in the layout system - middleware and ConditionalLayout handle everything:

```typescript
// In app/my-page/page.tsx
export default function MyPage() {
  // No auth logic needed!
  return (
    <div>
      {/* Your page content */}
    </div>
  )
}
```

Add route permissions to middleware if needed:
```typescript
// In lib/auth-middleware.ts
const protectedRoutes: RoutePermission[] = [
  // ... existing routes
  { path: '/my-page', roles: [UserRole.ADMIN] },
]
```

## Testing Checklist

- [ ] Login as different roles and verify access
- [ ] Try accessing unauthorized pages
- [ ] Navigate back/forward through browser
- [ ] Refresh page while authenticated
- [ ] Logout and verify redirect to login
- [ ] Check for console errors/warnings
- [ ] Test slow network conditions
- [ ] Verify no infinite redirect loops
- [ ] Check loading states are smooth
- [ ] Test callback URL after login

## Benefits Summary

✅ **No infinite redirect loops** - Each layer has clear responsibility
✅ **Graceful loading states** - No flickering or content flashing
✅ **Better performance** - Optimized session refetching
✅ **Cleaner code** - Removed redundant auth checks
✅ **Better UX** - Smooth transitions, clear feedback
✅ **Maintainable** - Centralized auth logic
✅ **Type-safe** - Full TypeScript support

## Files Changed

- ✨ **New**: `lib/hooks/useAuth.ts` - Centralized auth hook
- 🔧 **Modified**: `lib/auth-middleware.ts` - Improved redirect logic
- 🔧 **Modified**: `components/layout/ConditionalLayout.tsx` - Better loading states
- 🔧 **Modified**: `app/login/page.tsx` - Simplified redirect logic
- 🔧 **Modified**: `app/page.tsx` - Fixed home page redirects
- 🔧 **Modified**: `components/providers/SessionProvider.tsx` - Optimized config
- 🔧 **Modified**: `lib/hooks/index.ts` - Export new hooks

## Troubleshooting

### Issue: Still seeing redirect loops

**Check**:
1. Are there any pages with custom `router.push('/login')` or similar?
2. Is middleware matcher excluding the right routes?
3. Check browser console for redirect chains

**Solution**: Remove custom auth checks, rely on middleware + ConditionalLayout

### Issue: Page flashing during load

**Check**:
1. Is `isInitialLoad` state working correctly?
2. Is session being hydrated from server?

**Solution**: Ensure SessionProvider receives server session in layout

### Issue: Session not persisting

**Check**:
1. Are cookies being set correctly?
2. Is NEXTAUTH_SECRET configured?
3. Check network tab for session endpoint calls

**Solution**: Verify NextAuth configuration in `lib/auth.ts`

## Future Improvements

- [ ] Add session activity tracking
- [ ] Implement "Remember me" functionality
- [ ] Add rate limiting for login attempts
- [ ] Enhance audit logging for auth events
- [ ] Add multi-factor authentication support

