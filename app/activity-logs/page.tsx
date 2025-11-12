'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { Modal } from '@/components/ui'
import { useApiSWR, useApi } from '@/lib/hooks/useApi'
import { useCacheManager } from '@/lib/hooks/useCacheManager'
import { notify } from '@/lib/notification'


interface ActivityLog {
  id: number
  user_id: number
  action: string
  ip_address?: string
  user_agent?: string
  details?: string
  created_at: string
  user?: {
    full_name: string
    account_id: string
    role: string
    user_type: string
    email?: string
    status?: string
  }
}

export default function ActivityLogsPage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const [authReady, setAuthReady] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [actionFilter, setActionFilter] = useState('')
  const [userTypeFilter, setUserTypeFilter] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage, setItemsPerPage] = useState(25)
  const [dateRange, setDateRange] = useState({ start: '', end: '' })
  const [selectedLog, setSelectedLog] = useState<ActivityLog | null>(null)
  const [showModal, setShowModal] = useState(false)
  const [isExportModalOpen, setIsExportModalOpen] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [exportAction, setExportAction] = useState('')
  const [exportUserType, setExportUserType] = useState('')
  const [exportDateRange, setExportDateRange] = useState({ start: '', end: '' })

  // Cache management
  const { invalidateUserData } = useCacheManager()

  // Build API endpoint with filters
  const apiEndpoint = React.useMemo(() => {
    if (!authReady) return null
    
    const params = new URLSearchParams()
    if (searchTerm) params.append('search', searchTerm)
    if (actionFilter) params.append('action', actionFilter)
    if (userTypeFilter) params.append('userType', userTypeFilter)
    if (dateRange.start) params.append('dateFrom', dateRange.start)
    if (dateRange.end) params.append('dateTo', dateRange.end)
    params.append('page', currentPage.toString())
    params.append('limit', itemsPerPage.toString())
    
    return `/api/activity-logs?${params.toString()}`
  }, [authReady, searchTerm, actionFilter, userTypeFilter, dateRange.start, dateRange.end, currentPage, itemsPerPage])

  // SWR for activity logs data
  const { 
    data: logsResponse, 
    error, 
    isLoading, 
    mutate: refreshLogs 
  } = useApiSWR<{ logs: ActivityLog[]; total?: number; pagination?: { total?: number; page?: number; limit?: number } }>(apiEndpoint)

  const logs = logsResponse?.logs || []
  // Get total from API pagination - this is the TOTAL count across all pages
  const totalLogsFromAPI = logsResponse?.pagination?.total || logs.length

  useEffect(() => {
    const checkAuth = async () => {
      if (status === 'loading') {
        return
      }

      if (status === 'authenticated' && session?.user) {
        console.log('NextAuth session ready for activity logs')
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
            console.log('JWT token authentication ready for activity logs')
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

  const handleRefresh = () => {
    refreshLogs()
    notify.info('Refreshing', 'Updating activity logs...')
  }

  useEffect(() => {
    if (authReady) {
      refreshLogs()
    }
  }, [authReady, refreshLogs])

  // Since API does server-side pagination, we use the logs directly
  // No need for client-side filtering/slicing - API already handles this
  const currentLogs = logs
  
  // Calculate total pages based on API's total count
  const totalPages = Math.ceil(totalLogsFromAPI / itemsPerPage)
  const startIndex = (currentPage - 1) * itemsPerPage
  const endIndex = Math.min(startIndex + itemsPerPage, totalLogsFromAPI)

  useEffect(() => {
    setCurrentPage(1)
  }, [searchTerm, actionFilter, userTypeFilter, dateRange])

  const getActionIcon = (action: string) => {
    switch (action.toLowerCase()) {
      case 'login':
        return <i className="fas fa-sign-in-alt text-green-600"></i>
      case 'logout':
        return <i className="fas fa-sign-out-alt text-red-600"></i>
      case 'login_failed':
        return <i className="fas fa-exclamation-triangle text-red-500"></i>
      case 'user_create':
        return <i className="fas fa-user-plus text-green-600"></i>
      case 'user_update':
        return <i className="fas fa-user-edit text-blue-600"></i>
      case 'user_delete':
        return <i className="fas fa-user-times text-red-600"></i>
      case 'user_activate':
        return <i className="fas fa-user-check text-green-600"></i>
      case 'user_deactivate':
        return <i className="fas fa-user-slash text-red-600"></i>
      case 'profile_update':
        return <i className="fas fa-user-edit text-blue-600"></i>
      case 'password_change':
      case 'password_reset':
        return <i className="fas fa-key text-purple-600"></i>
      case 'status_change':
        return <i className="fas fa-toggle-on text-orange-600"></i>
      case 'book_add':
        return <i className="fas fa-book-medical text-green-600"></i>
      case 'book_update':
        return <i className="fas fa-book text-blue-600"></i>
      case 'book_delete':
        return <i className="fas fa-book-dead text-red-600"></i>
      case 'book_borrow':
        return <i className="fas fa-hand-holding text-indigo-600"></i>
      case 'book_return':
        return <i className="fas fa-undo text-green-600"></i>
      case 'system_config':
        return <i className="fas fa-cogs text-gray-600"></i>
      case 'backup_create':
        return <i className="fas fa-download text-blue-600"></i>
      case 'backup_restore':
        return <i className="fas fa-upload text-green-600"></i>
      case 'maintenance':
        return <i className="fas fa-tools text-orange-600"></i>
      default:
        return <i className="fas fa-info-circle text-gray-600"></i>
    }
  }

  const getActionBadgeColor = (action: string) => {
    switch (action.toLowerCase()) {
      case 'login':
        return 'bg-green-100 text-green-800'
      case 'logout':
        return 'bg-red-100 text-red-800'
      case 'user_create':
      case 'profile_update':
        return 'bg-blue-100 text-blue-800'
      case 'password_reset':
        return 'bg-purple-100 text-purple-800'
      case 'status_change':
        return 'bg-orange-100 text-orange-800'
      case 'book_add':
      case 'book_update':
      case 'book_delete':
        return 'bg-indigo-100 text-indigo-800'
      case 'system_config':
        return 'bg-gray-100 text-gray-800'
      default:
        return 'bg-gray-100 text-gray-800'
    }
  }

  const formatDateTime = (dateString: string) => {
    const date = new Date(dateString)
    return date.toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true
    })
  }

  const exportLogs = async () => {
    try {
      setIsExporting(true)
      const params = new URLSearchParams()
      // Map action to query to leverage existing server filtering
      if (exportAction) params.append('query', exportAction)
      // Only privileged roles can filter by userType
      const role = session?.user?.role as string | undefined
      const canFilterUserType = role === 'ADMIN' || role === 'SUPER_ADMIN'
      if (canFilterUserType && exportUserType) params.append('userType', exportUserType)
      if (exportDateRange.start) params.append('dateFrom', exportDateRange.start)
      if (exportDateRange.end) params.append('dateTo', exportDateRange.end)
      // Request a high limit to include all filtered rows
      params.append('page', '1')
      params.append('limit', '10000')

      const response = await fetch(`/api/activity-logs?${params.toString()}`, {
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' }
      })

      if (!response.ok) {
        console.error('Failed to fetch logs for export', response.status)
        return
      }

      const data = await response.json()
      const rows: ActivityLog[] = data.logs || data.data || []

      const headers = ['Date/Time', 'User', 'Action', 'Details', 'IP Address']
      const csvContent = [
        headers.join(','),
        ...rows.map(log => [
          formatDateTime(log.created_at),
          `"${log.user?.full_name || 'Unknown'} (${log.user?.account_id || 'N/A'})"`,
          log.action,
          `"${log.details || 'No details'}"`,
          log.ip_address || 'N/A'
        ].join(','))
      ].join('\n')

      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      link.download = `activity_logs_${new Date().toISOString().split('T')[0]}.csv`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      setIsExportModalOpen(false)
    } catch (e) {
      console.error('Export error', e)
    } finally {
      setIsExporting(false)
    }
  }

  const openLogModal = (log: ActivityLog) => {
    setSelectedLog(log)
    setShowModal(true)
  }

  const closeLogModal = () => {
    setSelectedLog(null)
    setShowModal(false)
  }

  if (!authReady) {
    return (
      <div className="px-6 py-4">
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-2"></div>
            <div className="text-sm text-gray-600">Checking authentication...</div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <>
      {/* Header */}
      <div className="bg-white shadow-sm border-b">
        <div className="px-6 py-3">
          <div className="flex items-center justify-between">
            <h1 className="text-xl font-semibold text-gray-800">
              Activity Logs
            </h1>
            <button 
              onClick={() => setIsExportModalOpen(true)}
              className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-md text-sm font-medium transition-colors"
            >
              <i className="fas fa-download mr-2"></i>
              Export CSV
            </button>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="px-6 py-4">
        {/* Search and Filters */}
        <div className="mb-6 space-y-4">
          <div className="flex flex-col lg:flex-row gap-4">
            <div className="flex-1 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {/* Action Filter */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Action</label>
                <select
                  value={actionFilter}
                  onChange={(e) => setActionFilter(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="">All Actions</option>
                  <option value="LOGIN">Login</option>
                  <option value="LOGOUT">Logout</option>
                  <option value="LOGIN_FAILED">Login Failed</option>
                  <option value="PROFILE_UPDATE">Profile Update</option>
                  <option value="PASSWORD_CHANGE">Password Change</option>
                  <option value="PASSWORD_RESET">Password Reset</option>
                  <option value="STATUS_CHANGE">Status Change</option>
                  <option value="BOOK_ADD">Book Add</option>
                  <option value="BOOK_UPDATE">Book Update</option>
                  <option value="BOOK_DELETE">Book Delete</option>
                  <option value="BOOK_BORROW">Book Borrow</option>
                  <option value="BOOK_RETURN">Book Return</option>
                  <option value="USER_CREATE">User Create</option>
                  <option value="USER_UPDATE">User Update</option>
                  <option value="USER_DELETE">User Delete</option>
                  <option value="USER_ACTIVATE">User Activate</option>
                  <option value="USER_DEACTIVATE">User Deactivate</option>
                  <option value="SYSTEM_CONFIG">System Config</option>
                  <option value="BACKUP_CREATE">Backup Create</option>
                  <option value="BACKUP_RESTORE">Backup Restore</option>
                  <option value="MAINTENANCE">Maintenance</option>
                </select>
              </div>

              {/* User Type Filter */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">User Type</label>
                <select
                  value={userTypeFilter}
                  onChange={(e) => setUserTypeFilter(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="">All User Types</option>
                  <option value="STUDENT">Student</option>
                  <option value="EMPLOYEE">Employee</option>
                  <option value="ALUMNI">Alumni</option>
                </select>
              </div>

              {/* Items per page */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Per Page</label>
                <select
                  value={itemsPerPage}
                  onChange={(e) => {
                    setItemsPerPage(Number(e.target.value))
                    setCurrentPage(1)
                  }}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value={25}>25 per page</option>
                  <option value={50}>50 per page</option>
                  <option value={100}>100 per page</option>
                  <option value={200}>200 per page</option>
                </select>
              </div>
            </div>

            {/* Search */}
            <div className="lg:w-80">
              <label className="block text-sm font-medium text-gray-700 mb-1">Search</label>
              <input
                type="text"
                placeholder="Search by user name, account ID, action..."
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>

          {/* Date Range Filters */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Start Date</label>
              <input
                type="date"
                value={dateRange.start}
                onChange={(e) => setDateRange(prev => ({ ...prev, start: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">End Date</label>
              <input
                type="date"
                value={dateRange.end}
                onChange={(e) => setDateRange(prev => ({ ...prev, end: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
          </div>
        </div>

        {/* Activity Logs Table */}
        <div className="bg-white shadow-md rounded-lg overflow-hidden">
          {isLoading ? (
            <div className="p-8 text-center">
              <div className="text-gray-500">Loading activity logs...</div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      User
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Activity
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Date & Time
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      IP Address
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {currentLogs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-6 py-8 text-center text-gray-500">
                        {searchTerm || actionFilter || userTypeFilter ? 'No activity logs found matching your filters.' : 'No activity logs found.'}
                      </td>
                    </tr>
                  ) : (
                    currentLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-gray-50">
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center">
                            <div className="flex-shrink-0 h-10 w-10">
                              <div className="h-10 w-10 rounded-full bg-indigo-500 flex items-center justify-center">
                                <span className="text-sm font-medium text-white">
                                  {log.user?.full_name ? log.user.full_name.charAt(0).toUpperCase() : '?'}
                                </span>
                              </div>
                            </div>
                            <div className="ml-4">
                              <div className="text-sm font-medium text-gray-900">
                                {log.user?.full_name || 'Unknown User'}
                              </div>
                              <div className="text-sm text-gray-500">
                                {log.user?.account_id || 'N/A'} • {log.user?.role || 'Unknown'}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center">
                            <div className="mr-3">
                              {getActionIcon(log.action)}
                            </div>
                            <div>
                              <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getActionBadgeColor(log.action)}`}>
                                {log.action.replace(/_/g, ' ')}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {formatDateTime(log.created_at)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {log.ip_address || 'N/A'}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          <button
                            onClick={() => openLogModal(log)}
                            className="text-indigo-600 hover:text-indigo-900 transition-colors"
                            title="View Details"
                          >
                            <i className="fas fa-eye"></i>
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Pagination - Always visible when there are logs */}
        {!isLoading && logs.length > 0 && (
          <div className="mt-4 flex items-center justify-between bg-white px-4 py-3 rounded-lg border border-gray-200 shadow-sm">
            <div className="text-sm font-medium text-gray-700">
              Showing {startIndex + 1} to {endIndex} of {totalLogsFromAPI} activity logs
            </div>
            {totalPages > 1 ? (
              <div className="flex items-center space-x-2">
              <button
                onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                disabled={currentPage === 1}
                className="px-3 py-2 text-sm font-medium border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <i className="fas fa-chevron-left"></i>
              </button>

              <div className="flex items-center space-x-1">
                {(() => {
                  const pages = [];
                  const maxPagesToShow = 7; // Total page numbers to show
                  
                  if (totalPages <= maxPagesToShow) {
                    // Show all pages if total is small
                    for (let i = 1; i <= totalPages; i++) {
                      pages.push(
                        <button
                          key={i}
                          onClick={() => setCurrentPage(i)}
                          className={`px-3 py-2 text-sm font-medium border rounded-md ${
                            currentPage === i
                              ? 'bg-blue-600 text-white border-blue-600'
                              : 'border-gray-300 hover:bg-gray-50'
                          }`}
                        >
                          {i}
                        </button>
                      );
                    }
                  } else {
                    // Always show first page
                    pages.push(
                      <button
                        key={1}
                        onClick={() => setCurrentPage(1)}
                        className={`px-3 py-2 text-sm font-medium border rounded-md ${
                          currentPage === 1
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'border-gray-300 hover:bg-gray-50'
                        }`}
                      >
                        1
                      </button>
                    );

                    // Show ellipsis if current page is far from start
                    if (currentPage > 3) {
                      pages.push(
                        <span key="ellipsis-start" className="px-2 text-gray-500">
                          ...
                        </span>
                      );
                    }

                    // Show pages around current page
                    const startPage = Math.max(2, currentPage - 1);
                    const endPage = Math.min(totalPages - 1, currentPage + 1);

                    for (let i = startPage; i <= endPage; i++) {
                      pages.push(
                        <button
                          key={i}
                          onClick={() => setCurrentPage(i)}
                          className={`px-3 py-2 text-sm font-medium border rounded-md ${
                            currentPage === i
                              ? 'bg-blue-600 text-white border-blue-600'
                              : 'border-gray-300 hover:bg-gray-50'
                          }`}
                        >
                          {i}
                        </button>
                      );
                    }

                    // Show ellipsis if current page is far from end
                    if (currentPage < totalPages - 2) {
                      pages.push(
                        <span key="ellipsis-end" className="px-2 text-gray-500">
                          ...
                        </span>
                      );
                    }

                    // Always show last page
                    pages.push(
                      <button
                        key={totalPages}
                        onClick={() => setCurrentPage(totalPages)}
                        className={`px-3 py-2 text-sm font-medium border rounded-md ${
                          currentPage === totalPages
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'border-gray-300 hover:bg-gray-50'
                        }`}
                      >
                        {totalPages}
                      </button>
                    );
                  }

                  return pages;
                })()}
              </div>

              <button
                onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                disabled={currentPage === totalPages}
                className="px-3 py-2 text-sm font-medium border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <i className="fas fa-chevron-right"></i>
              </button>
            </div>
            ) : (
              <div className="text-sm font-medium text-gray-500 flex items-center gap-2">
                <span className="px-3 py-2 bg-gray-50 border border-gray-300 rounded-md">
                  Page 1 of 1
                </span>
              </div>
            )}
          </div>
        )}

      </div>

      {/* Log Details Modal */}
      {showModal && selectedLog && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-11/12 md:w-3/4 lg:w-1/2 shadow-lg rounded-md bg-white">
            <div className="mt-3">
              {/* Modal Header */}
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-medium text-gray-900">
                  Activity Log Details
                </h3>
                <button
                  onClick={closeLogModal}
                  className="text-gray-400 hover:text-gray-600 transition-colors"
                >
                  <i className="fas fa-times text-xl"></i>
                </button>
              </div>

              {/* Modal Content */}
              <div className="space-y-4">
                {/* User Information */}
                <div className="bg-gray-50 p-4 rounded-lg">
                  <h4 className="text-sm font-medium text-gray-700 mb-2">User Information</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <span className="text-xs text-gray-500">Full Name:</span>
                      <p className="text-sm font-medium">{selectedLog.user?.full_name || 'Unknown'}</p>
                    </div>
                    <div>
                      <span className="text-xs text-gray-500">Account ID:</span>
                      <p className="text-sm font-medium">{selectedLog.user?.account_id || 'N/A'}</p>
                    </div>
                    <div>
                      <span className="text-xs text-gray-500">Role:</span>
                      <p className="text-sm font-medium">{selectedLog.user?.role || 'Unknown'}</p>
                    </div>
                    <div>
                      <span className="text-xs text-gray-500">User Type:</span>
                      <p className="text-sm font-medium">{selectedLog.user?.user_type || 'N/A'}</p>
                    </div>
                    <div>
                      <span className="text-xs text-gray-500">Email:</span>
                      <p className="text-sm font-medium">{selectedLog.user?.email || 'N/A'}</p>
                    </div>
                    <div>
                      <span className="text-xs text-gray-500">Status:</span>
                      <p className="text-sm font-medium">{selectedLog.user?.status || 'N/A'}</p>
                    </div>
                  </div>
                </div>

                {/* Activity Information */}
                <div className="bg-gray-50 p-4 rounded-lg">
                  <h4 className="text-sm font-medium text-gray-700 mb-2">Activity Information</h4>
                  <div className="space-y-3">
                    <div>
                      <span className="text-xs text-gray-500">Action:</span>
                      <div className="flex items-center mt-1">
                        <div className="mr-2">
                          {getActionIcon(selectedLog.action)}
                        </div>
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getActionBadgeColor(selectedLog.action)}`}>
                          {selectedLog.action.replace(/_/g, ' ')}
                        </span>
                      </div>
                    </div>
                    <div>
                      <span className="text-xs text-gray-500">Details:</span>
                      <p className="text-sm mt-1 bg-white p-3 rounded border">
                        {selectedLog.details || 'No additional details available'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Technical Information */}
                <div className="bg-gray-50 p-4 rounded-lg">
                  <h4 className="text-sm font-medium text-gray-700 mb-2">Technical Information</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <span className="text-xs text-gray-500">Date & Time:</span>
                      <p className="text-sm font-medium">{formatDateTime(selectedLog.created_at)}</p>
                    </div>
                    <div>
                      <span className="text-xs text-gray-500">IP Address:</span>
                      <p className="text-sm font-medium">{selectedLog.ip_address || 'N/A'}</p>
                    </div>
                    <div className="md:col-span-2">
                      <span className="text-xs text-gray-500">User Agent:</span>
                      <p className="text-sm font-medium break-all">{selectedLog.user_agent || 'N/A'}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="flex justify-end mt-6">
                <button
                  onClick={closeLogModal}
                  className="bg-gray-500 hover:bg-gray-600 text-white px-4 py-2 rounded-md text-sm font-medium transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Export Filters Modal */}
      <Modal isOpen={isExportModalOpen} onClose={() => setIsExportModalOpen(false)} title="Export Activity Logs" size="lg">
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Action</label>
                <select
                  value={exportAction}
                  onChange={(e) => setExportAction(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="">All Actions</option>
                  <option value="LOGIN">Login</option>
                  <option value="LOGOUT">Logout</option>
                  <option value="LOGIN_FAILED">Login Failed</option>
                  <option value="PROFILE_UPDATE">Profile Update</option>
                  <option value="PASSWORD_CHANGE">Password Change</option>
                  <option value="PASSWORD_RESET">Password Reset</option>
                  <option value="STATUS_CHANGE">Status Change</option>
                  <option value="BOOK_ADD">Book Add</option>
                  <option value="BOOK_UPDATE">Book Update</option>
                  <option value="BOOK_DELETE">Book Delete</option>
                  <option value="BOOK_BORROW">Book Borrow</option>
                  <option value="BOOK_RETURN">Book Return</option>
                  <option value="USER_CREATE">User Create</option>
                  <option value="USER_UPDATE">User Update</option>
                  <option value="USER_DELETE">User Delete</option>
                  <option value="USER_ACTIVATE">User Activate</option>
                  <option value="USER_DEACTIVATE">User Deactivate</option>
                  <option value="SYSTEM_CONFIG">System Config</option>
                  <option value="BACKUP_CREATE">Backup Create</option>
                  <option value="BACKUP_RESTORE">Backup Restore</option>
                  <option value="MAINTENANCE">Maintenance</option>
                </select>
              </div>

            {(session?.user?.role === 'ADMIN' || session?.user?.role === 'SUPER_ADMIN') && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">User Type</label>
                <select
                  value={exportUserType}
                  onChange={(e) => setExportUserType(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="">All User Types</option>
                  <option value="STUDENT">Student</option>
                  <option value="EMPLOYEE">Employee</option>
                  <option value="ALUMNI">Alumni</option>
                </select>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Start Date</label>
              <input
                type="date"
                value={exportDateRange.start}
                onChange={(e) => setExportDateRange(prev => ({ ...prev, start: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">End Date</label>
              <input
                type="date"
                value={exportDateRange.end}
                onChange={(e) => setExportDateRange(prev => ({ ...prev, end: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
          </div>

          <div className="flex justify-end space-x-2 pt-2">
            <button
              onClick={() => setIsExportModalOpen(false)}
              className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50"
              disabled={isExporting}
            >
              Cancel
            </button>
            <button
              onClick={exportLogs}
              className={`px-4 py-2 text-sm rounded-md text-white ${isExporting ? 'bg-green-400' : 'bg-green-600 hover:bg-green-700'}`}
              disabled={isExporting}
            >
              {isExporting ? 'Exporting...' : 'Export CSV'}
            </button>
          </div>
        </div>
      </Modal>
    </>
  )
}
