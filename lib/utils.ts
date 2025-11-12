import { type ClassValue, clsx } from 'clsx'
import { UserRole, UserType, PaginatedResponse, SearchFilters } from '@/types'
import { PAGINATION, VALIDATION } from './constants'

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs)
}

export function formatDate(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

export function formatDateTime(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date
  return d.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatTime(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date
  return d.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'PHP',
  }).format(amount)
}

export function formatPenalty(penalty: any): string {
  const penaltyNum = Number(penalty || 0)
  return penaltyNum > 0 ? `₱${penaltyNum.toFixed(2)}` : '-'
}

export function hasPenalty(penalty: any): boolean {
  return penalty != null && Number(penalty) > 0
}

export function calculateDaysDifference(start: Date, end: Date): number {
  const diffTime = Math.abs(end.getTime() - start.getTime())
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24))
}

export function calculateHoursDifference(start: Date, end: Date): number {
  const diffTime = Math.abs(end.getTime() - start.getTime())
  return Math.ceil(diffTime / (1000 * 60 * 60))
}

export function isOverdue(dueDate: Date): boolean {
  return new Date() > dueDate
}

export function getDaysOverdue(dueDate: Date): number {
  if (!isOverdue(dueDate)) return 0
  return calculateDaysDifference(dueDate, new Date())
}

export function getHoursOverdue(dueDate: Date): number {
  if (!isOverdue(dueDate)) return 0
  return calculateHoursDifference(dueDate, new Date())
}

export function generateAccountId(userType: UserType, year?: string): string {
  const prefix = userType.charAt(0).toUpperCase()
  const currentYear = year || new Date().getFullYear().toString().slice(-2)
  const randomNum = Math.floor(Math.random() * 10000).toString().padStart(4, '0')
  return `${prefix}${currentYear}${randomNum}`
}

export function generateRFIDCode(): string {
  return Math.random().toString(36).substring(2, 15).toUpperCase()
}

// Email validation moved to validations.ts to avoid conflicts

// Password validation moved to validations.ts to avoid conflicts

// Username validation moved to validations.ts to avoid conflicts

export function sanitizeString(input: string): string {
  return input.trim().replace(/\s+/g, ' ')
}

export function capitalizeWords(str: string): string {
  return str.replace(/\w\S*/g, (txt) => 
    txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase()
  )
}

export function getInitials(name: string): string {
  return name
    .split(' ')
    .map(word => word.charAt(0).toUpperCase())
    .join('')
    .slice(0, 2)
}

export function hasRole(userRole: UserRole, allowedRoles: UserRole[]): boolean {
  return allowedRoles.includes(userRole)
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

export function createPaginationResponse<T>(
  data: T[],
  total: number,
  page: number,
  limit: number
): PaginatedResponse<T> {
  const totalPages = Math.ceil(total / limit)
  
  return {
    success: true,
    data,
    pagination: {
      page,
      limit,
      total,
      totalPages,
    },
  }
}

export function validatePagination(page?: number, limit?: number) {
  const validatedPage = Math.max(1, page || PAGINATION.DEFAULT_PAGE)
  const validatedLimit = Math.min(
    PAGINATION.MAX_LIMIT,
    Math.max(PAGINATION.MIN_LIMIT, limit || PAGINATION.DEFAULT_LIMIT)
  )
  
  return { page: validatedPage, limit: validatedLimit }
}

export function buildSearchQuery(filters: SearchFilters) {
  const where: any = {}
  
  if (filters.query) {
    where.OR = [
      { full_name: { contains: filters.query } },
      { account_id: { contains: filters.query } },
      { email: { contains: filters.query } },
    ]
  }
  
  if (filters.userType) {
    where.user_type = filters.userType
  }
  
  if (filters.department) {
    where.department = filters.department
  }
  
  if (filters.yearLevel) {
    where.year_level = filters.yearLevel
  }
  
  if (filters.status) {
    where.status = filters.status
  }
  
  if (filters.dateFrom || filters.dateTo) {
    where.created_at = {}
    if (filters.dateFrom) {
      where.created_at.gte = filters.dateFrom
    }
    if (filters.dateTo) {
      where.created_at.lte = filters.dateTo
    }
  }
  
  return where
}

export function buildOrderBy(sortBy?: string, sortOrder?: 'asc' | 'desc') {
  if (!sortBy) return { created_at: 'desc' }
  
  return {
    [sortBy]: sortOrder || 'asc'
  }
}

export function debounce<T extends (...args: any[]) => any>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: NodeJS.Timeout | null = null
  
  return (...args: Parameters<T>) => {
    if (timeout) clearTimeout(timeout)
    timeout = setTimeout(() => func(...args), wait)
  }
}

export function throttle<T extends (...args: any[]) => any>(
  func: T,
  limit: number
): (...args: Parameters<T>) => void {
  let inThrottle: boolean
  
  return (...args: Parameters<T>) => {
    if (!inThrottle) {
      func(...args)
      inThrottle = true
      setTimeout(() => (inThrottle = false), limit)
    }
  }
}

export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

export function generateSlug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w ]+/g, '')
    .replace(/ +/g, '-')
}

export function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text
  return text.slice(0, maxLength) + '...'
}

export function parseJSON<T>(jsonString: string, fallback: T): T {
  try {
    return JSON.parse(jsonString)
  } catch {
    return fallback
  }
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  if (typeof error === 'string') return error
  return 'An unknown error occurred'
}

export function removeEmptyValues<T extends Record<string, any>>(obj: T): Partial<T> {
  const result: Partial<T> = {}
  
  for (const [key, value] of Object.entries(obj)) {
    if (value !== null && value !== undefined && value !== '') {
      result[key as keyof T] = value
    }
  }
  
  return result
}

export function pick<T extends Record<string, any>, K extends keyof T>(
  obj: T,
  keys: K[]
): Pick<T, K> {
  const result = {} as Pick<T, K>
  
  for (const key of keys) {
    if (key in obj) {
      result[key] = obj[key]
    }
  }
  
  return result
}

export function omit<T extends Record<string, any>, K extends keyof T>(
  obj: T,
  keys: K[]
): Omit<T, K> {
  const result = { ...obj }
  
  for (const key of keys) {
    delete result[key]
  }
  
  return result
}
