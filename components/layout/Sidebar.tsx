'use client'

import { useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { usePathname } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { cn } from '@/lib/utils'
import { useLocalStorage } from '@/lib/hooks/useLocalStorage'
import { NAVIGATION_ITEMS } from '@/lib/constants'
import { hasPermission } from '@/lib/roles'
import { UserRole, NavigationItem } from '@/types'
import { Icon } from '@/components/ui/icon'
import { SignOutButton } from '@/components/ui/sign-out-button'

interface SidebarProps {
  isOpen: boolean
  onToggle: () => void
  isCollapsed: boolean
  onCollapsedToggle: () => void
}

export function Sidebar({ isOpen, onToggle, isCollapsed, onCollapsedToggle }: SidebarProps) {
  const { data: session } = useSession()
  const pathname = usePathname()
  const [expandedItems, setExpandedItems] = useState<string[]>([])

  if (!session) return null

  const userRole = session.user.role as UserRole

  const toggleExpanded = (itemName: string) => {
    setExpandedItems(prev =>
      prev.includes(itemName)
        ? prev.filter(name => name !== itemName)
        : [...prev, itemName]
    )
  }

  const filteredNavItems = NAVIGATION_ITEMS.filter(item =>
    hasPermission(userRole, item.roles)
  )

  const renderNavItem = (item: NavigationItem, level = 0) => {
    const hasChildren = item.children && item.children.length > 0
    const isExpanded = expandedItems.includes(item.name)
    const isActive = pathname === item.href || (hasChildren && item.children?.some(child => pathname === child.href))
    const filteredChildren = item.children?.filter(child => hasPermission(userRole, child.roles)) || []

    // Don't show children when collapsed
    const shouldShowChildren = hasChildren && isExpanded && !isCollapsed && filteredChildren.length > 0

    return (
      <div key={item.name} className={cn('mb-1', level > 0 && !isCollapsed && 'ml-4')}>
        {hasChildren ? (
          <button
            onClick={() => !isCollapsed && toggleExpanded(item.name)}
            className={cn(
              'w-full flex items-center rounded-lg transition-all duration-200',
              'hover:bg-blue-50 hover:text-blue-700',
              isActive ? 'bg-blue-100 text-blue-700 font-medium' : 'text-gray-700',
              isCollapsed ? 'justify-center px-3 py-2' : 'justify-between px-3 py-2 text-left'
            )}
            title={isCollapsed ? item.name : undefined}
          >
            <div className={cn('flex items-center', isCollapsed ? 'justify-center' : 'space-x-3')}>
              <Icon name={item.icon} size={isCollapsed ? 'lg' : 'md'} />
              {!isCollapsed && <span className="text-sm">{item.name}</span>}
            </div>
            {!isCollapsed && (
              <Icon 
                name="fa-chevron-down" 
                size="sm" 
                className={cn('transition-transform', isExpanded && 'rotate-180')} 
              />
            )}
          </button>
        ) : (
          <Link
            href={item.href}
            className={cn(
              'flex items-center rounded-lg transition-all duration-200',
              'hover:bg-blue-50 hover:text-blue-700',
              isActive ? 'bg-blue-100 text-blue-700 font-medium' : 'text-gray-700',
              isCollapsed ? 'justify-center px-3 py-2' : 'space-x-3 px-3 py-2'
            )}
            title={isCollapsed ? item.name : undefined}
          >
            <Icon name={item.icon} size={isCollapsed ? 'lg' : 'md'} />
            {!isCollapsed && <span className="text-sm">{item.name}</span>}
          </Link>
        )}
        
        {shouldShowChildren && (
          <div className="mt-1 space-y-1">
            {filteredChildren.map(child => renderNavItem(child, level + 1))}
          </div>
        )}
      </div>
    )
  }

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-20 lg:hidden"
          onClick={onToggle}
        />
      )}
      
      <aside
        className={cn(
          'fixed top-0 left-0 z-30 h-full bg-white border-r border-gray-200 transition-all duration-300 ease-in-out',
          'lg:translate-x-0',
          isCollapsed ? 'w-16' : 'w-64',
          isOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="flex flex-col h-full">
          <div className={cn(
            'flex items-center border-b border-gray-200 transition-all duration-300',
            isCollapsed ? 'justify-center p-3' : 'justify-between p-4'
          )}>
            {isCollapsed ? (
              <div className="w-12 h-12 flex items-center justify-center">
                <Image 
                  src="/logo-dwcc.png" 
                  alt="DWCC Logo" 
                  width={48}
                  height={48}
                  className="object-contain"
                  priority
                />
              </div>
            ) : (
              <>
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 flex items-center justify-center">
                    <Image 
                      src="/logo-dwcc.png" 
                      alt="DWCC Logo" 
                      width={40}
                      height={40}
                      className="object-contain"
                      priority
                    />
                  </div>
                  <div>
                    <h1 className="text-lg font-bold text-gray-900">AccessLib</h1>
                    <p className="text-xs text-gray-500">DWCC Library</p>
                  </div>
                </div>
                <button
                  onClick={onToggle}
                  className="lg:hidden p-2 rounded-md hover:bg-gray-100"
                >
                  <Icon name="fa-times" size="md" />
                </button>
              </>
            )}
          </div>

          <nav className={cn(
            'flex-1 overflow-y-auto transition-all duration-300',
            isCollapsed ? 'px-2 py-3 space-y-1' : 'px-3 py-3 space-y-1'
          )}>
            {filteredNavItems.map(item => renderNavItem(item))}
          </nav>

          <div className={cn(
            'border-t border-gray-200 transition-all duration-300',
            isCollapsed ? 'p-2' : 'p-3'
          )}>
            <div className={cn(
              'mb-3 bg-gray-50 rounded-lg transition-all duration-300',
              isCollapsed ? 'p-2' : 'p-3'
            )}>
              {isCollapsed ? (
                <div className="flex justify-center">
                  <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center">
                    <span className="text-white text-sm font-medium">
                      {session.user.name?.charAt(0) || 'U'}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="flex items-center space-x-3">
                  <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center">
                    <span className="text-white text-sm font-medium">
                      {session.user.name?.charAt(0) || 'U'}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">
                      {session.user.name}
                    </p>
                    <p className="text-xs text-gray-500 truncate">
                      {session.user.role?.replace('_', ' ') || 'Unknown Role'}
                    </p>
                  </div>
                </div>
              )}
            </div>
            <SignOutButton collapsed={isCollapsed} />
          </div>
        </div>
      </aside>
    </>
  )
}
