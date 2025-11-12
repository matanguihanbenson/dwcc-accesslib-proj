'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { MainLayout } from './MainLayout'
import { UserRole } from '@/types'
import { NAVIGATION_ITEMS } from '@/lib/constants'
import { hasPermission } from '@/lib/roles'

interface ConditionalLayoutProps {
  children: React.ReactNode
}

// Public pages that don't need authentication
const PUBLIC_ROUTES = [
  '/',
  '/about',
  '/contact',
  '/browse'
]

// Pages that are special-cased (e.g., login)
const AUTH_REDIRECT_ROUTES = [
  '/login'
]

// Create a flat map of all routes and their required roles
const createRoutePermissions = () => {
  const routes: Record<string, readonly UserRole[]> = {}
  
  // Add navigation items
  NAVIGATION_ITEMS.forEach(item => {
    routes[item.href] = item.roles
    
    if (item.children) {
      item.children.forEach(child => {
        routes[child.href] = child.roles
      })
    }
  })
  
  // Add additional routes not in navigation
  routes['/books/add'] = [UserRole.ADMIN, UserRole.STAFF]
  routes['/books/borrow'] = [UserRole.STAFF]
  routes['/books/return'] = [UserRole.STAFF]
  routes['/books-debug'] = [UserRole.SUPER_ADMIN]
  routes['/admin/overdue-tracking'] = [UserRole.SUPER_ADMIN, UserRole.ADMIN]
  routes['/users/register'] = [UserRole.SUPER_ADMIN, UserRole.ADMIN]
  
  // Add user detail routes
  routes['/users/[id]'] = [UserRole.SUPER_ADMIN, UserRole.ADMIN]
  
  return routes
}

const ROUTE_PERMISSIONS = createRoutePermissions()

export function ConditionalLayout({ children }: ConditionalLayoutProps) {
  const pathname = usePathname()
  const router = useRouter()
  const { data: session, status } = useSession()
  
  // Only show loading on initial mount, not on every status check
  // This prevents infinite loading loops after login
  if (status === 'loading' && !session) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    )
  }
  
  // Handle public routes (including login when not authenticated)
  const isPublicRoute = PUBLIC_ROUTES.includes(pathname)
  const isAuthRedirectRoute = AUTH_REDIRECT_ROUTES.includes(pathname)
  const isAuthenticated = status === 'authenticated' && session
  
  if (isPublicRoute || (isAuthRedirectRoute && !isAuthenticated)) {
    return <>{children}</>
  }
  
  // Handle protected routes for authenticated users
  if (isAuthenticated) {
    const userRole = session.user.role as UserRole
    let requiredRoles = ROUTE_PERMISSIONS[pathname]
    if (!requiredRoles && pathname.startsWith('/users/') && pathname !== '/users/register') {
      requiredRoles = ROUTE_PERMISSIONS['/users/[id]']
    }
    const authorized = !requiredRoles || hasPermission(userRole, requiredRoles)
    if (authorized) {
      return <MainLayout>{children}</MainLayout>
    }
    return (
      <MainLayout>
        <div className="min-h-[40vh] flex flex-col items-center justify-center text-center gap-4">
          <h2 className="text-xl font-semibold text-gray-800">Access Denied</h2>
          <p className="text-gray-600 max-w-md text-sm">You do not have permission to view this page. If you believe this is an error, contact an administrator.</p>
          <button
            onClick={() => router.replace('/dashboard')}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm rounded-md"
          >Go to Dashboard</button>
        </div>
      </MainLayout>
    )
  }
  
  // Fallback loading state while middleware performs redirects for unauthenticated users
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
        <p className="text-gray-600">Loading...</p>
      </div>
    </div>
  )
}
