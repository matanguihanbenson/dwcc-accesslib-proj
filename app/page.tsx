'use client'

import { useEffect } from 'react'
import { useSession } from 'next-auth/react'
import { LoadingScreen } from '@/components/ui'

export default function HomePage() {
  const { data: session, status } = useSession()
  
  useEffect(() => {
    // If authenticated, redirect to dashboard
    if (status === 'authenticated' && session) {
      window.location.href = '/dashboard'
    } else if (status === 'unauthenticated') {
      // If not authenticated, redirect to login
      window.location.href = '/login'
    }
  }, [status, session])
  
  return <LoadingScreen message="Redirecting..." />
}
