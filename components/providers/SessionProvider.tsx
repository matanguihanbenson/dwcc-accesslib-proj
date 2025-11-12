'use client'

import { SessionProvider as NextAuthSessionProvider } from 'next-auth/react'
import { Session } from 'next-auth'

interface Props {
  children: React.ReactNode
  session: Session | null
}

export function SessionProvider({ children, session }: Props) {
  return (
    <NextAuthSessionProvider 
      session={session}
      // Refetch interval - check every 5 minutes for session changes
      refetchInterval={5 * 60}
      // Enable refetch on window focus to catch session changes (e.g., after login)
      // but only if last fetch was > 60 seconds ago (prevents excessive refetching)
      refetchOnWindowFocus={true}
      refetchWhenOffline={false}
    >
      {children}
    </NextAuthSessionProvider>
  )
}
