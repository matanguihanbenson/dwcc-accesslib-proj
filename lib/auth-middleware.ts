import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { UserRole } from '@/types'
// Import config only on the server. Do not import this file client-side.
import config from './config'

export interface RoutePermission {
  path: string
  roles: UserRole[]
  exact?: boolean
}

const protectedRoutes: RoutePermission[] = [
  { path: '/dashboard', roles: [UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.STAFF, UserRole.USER] },
  { path: '/admin-accounts', roles: [UserRole.SUPER_ADMIN] },
  { path: '/staff-accounts', roles: [UserRole.ADMIN] },
  { path: '/library-users', roles: [UserRole.SUPER_ADMIN, UserRole.ADMIN] },
  { path: '/users', roles: [UserRole.SUPER_ADMIN, UserRole.ADMIN] },
  { path: '/books/add', roles: [UserRole.ADMIN, UserRole.STAFF] },
  { path: '/books/return', roles: [UserRole.ADMIN, UserRole.STAFF] },
  { path: '/books', roles: [UserRole.ADMIN, UserRole.STAFF] },
  { path: '/books/categories', roles: [UserRole.ADMIN] },
  { path: '/books/sections', roles: [UserRole.ADMIN] },
  { path: '/lockers', roles: [UserRole.ADMIN, UserRole.STAFF] },
  { path: '/entry-monitoring', roles: [UserRole.ADMIN, UserRole.STAFF] },
  { path: '/overdue', roles: [UserRole.ADMIN, UserRole.STAFF] },
  { path: '/user-penalties', roles: [UserRole.ADMIN, UserRole.STAFF] },
  { path: '/reports', roles: [UserRole.ADMIN] },
  { path: '/activity-logs', roles: [UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.STAFF] },
  { path: '/profile', roles: [UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.STAFF, UserRole.USER] },
  { path: '/browse', roles: [UserRole.USER], exact: true },
]

const publicRoutes = ['/login', '/api/auth', '/']

export async function authMiddleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // If user is authenticated and visits the login page, send them to dashboard
  if (pathname.startsWith('/login')) {
    try {
      const token = await getToken({
        req: request,
        secret: config.get('NEXTAUTH_SECRET'),
      })
      if (token) {
        const dashboardUrl = new URL('/dashboard', request.url)
        return NextResponse.redirect(dashboardUrl)
      }
    } catch {
      // ignore and proceed to next
    }
    return NextResponse.next()
  }
  
  // Only treat exact public routes as public. Note: middleware doesn't run for /api anyway due to matcher.
  if (pathname === '/' || pathname === '/login') {
    return NextResponse.next()
  }

  try {
    const token = await getToken({
      req: request,
      secret: config.get('NEXTAUTH_SECRET'),
    })

    if (!token) {
      return redirectToLogin(request)
    }

    const userRole = token.role as UserRole

    const matchedRoute = protectedRoutes.find(route => {
      if (route.exact) {
        return pathname === route.path
      }
      return pathname.startsWith(route.path)
    })

    if (matchedRoute && !matchedRoute.roles.includes(userRole)) {
      // Unauthorized access - redirect to dashboard without query params
      if (pathname === '/dashboard') {
        return NextResponse.next()
      }
      const dashboardUrl = new URL('/dashboard', request.url)
      return NextResponse.redirect(dashboardUrl)
    }

    if (pathname === '/' && token) {
      // Authenticated user on home page - redirect to dashboard
      const dashboardUrl = new URL('/dashboard', request.url)
      return NextResponse.redirect(dashboardUrl)
    }

    return NextResponse.next()
  } catch (error) {
    console.error('Auth middleware error:', error)
    return redirectToLogin(request)
  }
}

function redirectToLogin(request: NextRequest) {
  const loginUrl = new URL('/login', request.url)
  loginUrl.searchParams.set('callbackUrl', request.url)
  return NextResponse.redirect(loginUrl)
}

export function hasPermission(userRole: UserRole, requiredRoles: readonly UserRole[]): boolean {
  return requiredRoles.includes(userRole)
}

export function isAdmin(role: UserRole): boolean {
  return role === UserRole.SUPER_ADMIN || role === UserRole.ADMIN
}

export function isSuperAdmin(role: UserRole): boolean {
  return role === UserRole.SUPER_ADMIN
}

export function isStaff(role: UserRole): boolean {
  return role === UserRole.STAFF || isAdmin(role)
}

export function canManageUsers(role: UserRole): boolean {
  return isAdmin(role)
}

export function canManageBooks(role: UserRole): boolean {
  return isStaff(role)
}

export function canViewReports(role: UserRole): boolean {
  return isAdmin(role)
}

export function canViewAuditLogs(role: UserRole): boolean {
  return isAdmin(role)
}

export function canManageSystem(role: UserRole): boolean {
  return isSuperAdmin(role)
}
