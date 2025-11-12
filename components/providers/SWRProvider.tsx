'use client'

import { SWRConfig } from 'swr'
import { ReactNode } from 'react'

// Global SWR configuration
const swrConfig = {
  refreshInterval: 0, // Disable automatic polling by default
  revalidateOnFocus: true, // Revalidate when window regains focus
  revalidateOnReconnect: true, // Revalidate when connection is restored
  dedupingInterval: 2000, // Dedupe requests within 2 seconds
  errorRetryCount: 3, // Retry failed requests 3 times
  errorRetryInterval: 5000, // Wait 5 seconds between retries
  keepPreviousData: true, // Show previous data while fetching new data
  
  onError: (error: any) => {
    // Global error handling
    console.error('SWR Error:', error)
    
    // You can add global error notifications here if needed
    // For now, let individual components handle their errors
  },

  onSuccess: (data: any, key: string) => {
    // Global success handling (optional)
    // console.log('SWR Success:', key, data)
  }
}

interface SWRProviderProps {
  children: ReactNode
}

export function SWRProvider({ children }: SWRProviderProps) {
  return (
    <SWRConfig value={swrConfig}>
      {children}
    </SWRConfig>
  )
}
