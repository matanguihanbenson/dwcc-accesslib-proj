'use client'

import { useState, useEffect } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { UserRole } from '@/types'

interface SettingCategory {
  id: string
  title: string
  description: string
  icon: string
  href: string
  color: string
}

const settingCategories: SettingCategory[] = [
  {
    id: 'fines',
    title: 'Fine System',
    description: 'Configure fine rates for books and lockers, grace periods, and maximum fine amounts',
    icon: 'fa-money-bill-wave',
    href: '/system-settings/fines',
    color: 'text-green-600'
  },
  // Future settings categories can be added here
  // {
  //   id: 'notifications',
  //   title: 'Notification Settings',
  //   description: 'Configure email notifications, reminders, and alert preferences',
  //   icon: 'fa-bell',
  //   href: '/system-settings/notifications',
  //   color: 'text-blue-600'
  // },
  // {
  //   id: 'security',
  //   title: 'Security Settings',
  //   description: 'Configure password policies, session timeouts, and access controls',
  //   icon: 'fa-shield-alt',
  //   href: '/system-settings/security',
  //   color: 'text-red-600'
  // }
]

export default function SystemSettingsPage() {
  const { data: session, status } = useSession()
  const router = useRouter()

  useEffect(() => {
    if (status === 'loading') return
    if (!session) {
      router.push('/login')
      return
    }
    const userRole = session.user.role as UserRole
    if (userRole !== UserRole.SUPER_ADMIN) {
      router.push('/dashboard')
      return
    }
  }, [session, status, router])

  if (status === 'loading') {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-lg">Loading...</div>
      </div>
    )
  }

  return (
    <div className="container mx-auto px-6 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">System Settings</h1>
        <p className="text-gray-600 mt-2">Configure system-wide settings and parameters</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {settingCategories.map((category) => (
          <Link key={category.id} href={category.href}>
            <Card className="hover:shadow-md transition-shadow cursor-pointer border hover:border-blue-300">
              <CardContent className="p-4">
                <div className="flex items-center gap-3 mb-2">
                  <i className={`fas ${category.icon} ${category.color} text-lg`}></i>
                  <span className="font-medium">{category.title}</span>
                </div>
                <p className="text-gray-600 text-xs mb-3 line-clamp-2">
                  {category.description}
                </p>
                <div className="flex items-center text-blue-600 text-xs">
                  <span>Configure</span>
                  <i className="fas fa-chevron-right ml-1 text-xs"></i>
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  )
}
