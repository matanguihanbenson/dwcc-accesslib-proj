'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import OverdueBooksTable from '@/components/overdue/OverdueBooksTable'
import OverdueLockerTable from '@/components/overdue/OverdueLockerTable'
import SendOverdueNotificationModal from '@/components/modals/SendOverdueNotificationModal'
import { notify } from '@/lib/notification'
import { UserRole } from '@/types'

interface OverdueBook {
  transaction_id: number
  borrow_date: string
  due_date: string
  penalty: number
  days_overdue: number
  calculated_penalty: number
  remaining_balance: number
  book: {
    title: string
    book_author: string
    category: string
  }
  user?: {
    user_id: number
    full_name: string
    email: string
    user_type: string
    course?: string
    department?: string
    contact_number?: string
    account_id: string
  } | null
  department?: {
    department_id: number
    name: string
  }
  office?: {
    office_id: number
    name: string
  }
  borrower_representative?: string
}

interface OverdueLocker {
  transaction_id: number
  borrow_time: string
  penalty: number
  hours_used: number
  days_used: number
  calculated_penalty: number
  remaining_balance: number
  locker: {
    locker_number: string
    status: string
  }
  user: {
    user_id: number
    full_name: string
    email: string
    user_type: string
    course?: string
    department?: string
    contact_number?: string
    account_id: string
  }
}

interface OverdueData {
  overdue_books?: OverdueBook[]
  overdue_lockers?: OverdueLocker[]
  summary: {
    total_overdue_books: number
    total_overdue_lockers: number
    total_book_penalties: number
    total_locker_penalties: number
  }
}

export default function OverdueManagementPage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const [overdueData, setOverdueData] = useState<OverdueData | null>(null)
  const [loading, setLoading] = useState(true)
  const [authReady, setAuthReady] = useState(false)
  const [activeTab, setActiveTab] = useState<'books' | 'lockers' | 'history' | 'settings'>('books')
  const [searchTerm, setSearchTerm] = useState('')
  const [filterType, setFilterType] = useState('all')
  const [paymentHistory, setPaymentHistory] = useState<any[]>([])
  const [loadingHistory, setLoadingHistory] = useState(false)
  const [showNotificationModal, setShowNotificationModal] = useState(false)
  const [fineSettings, setFineSettings] = useState({
    book_fine_per_day: 5,
    locker_fine_per_hour: 20,
    max_book_fine: 100,
    max_locker_fine: 500,
    grace_period_days: 3,
    grace_period_hours: 2,
  })
  const [loadingSettings, setLoadingSettings] = useState(false)
  const [savingSettings, setSavingSettings] = useState(false)

  useEffect(() => {
    const checkAuth = async () => {
      if (status === 'loading') {
        return
      }

      if (status === 'authenticated' && session?.user) {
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
            setAuthReady(true)
          } else {
            router.push('/login')
            return
          }
        } catch (error) {
          router.push('/login')
          return
        }
      }
    }

    checkAuth()
  }, [session, status, router])

  const fetchOverdueData = useCallback(async (type: 'all' | 'books' | 'lockers' = 'all') => {
    try {
      setLoading(true)
      
      const response = await fetch(`/api/overdue?type=${type}`, {
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-cache',
          'Pragma': 'no-cache'
        },
      })
      
      if (response.ok) {
        const data = await response.json()
        setOverdueData(data)
      } else {
        const errorData = await response.text()
        
        if (response.status === 403) {
          router.push('/dashboard')
        } else if (response.status === 401) {
          router.push('/login')
        } else {
          await notify.error('Error', 'Failed to fetch overdue data')
        }
      }
    } catch (error) {
      await notify.error('Error', 'Network error occurred while fetching overdue data')
    } finally {
      setLoading(false)
    }
  }, [router])

  useEffect(() => {
    if (authReady) {
      fetchOverdueData()
    }
  }, [authReady, fetchOverdueData])

  const fetchPaymentHistory = useCallback(async () => {
    try {
      setLoadingHistory(true)
      const response = await fetch('/api/overdue/payment-history', {
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-cache',
          'Pragma': 'no-cache'
        }
      })
      
      if (response.ok) {
        const data = await response.json()
        setPaymentHistory(data.settlements || [])
      } else {
      }
    } catch (error) {
    } finally {
      setLoadingHistory(false)
    }
  }, [])

  useEffect(() => {
    if (authReady && activeTab === 'history') {
      fetchPaymentHistory()
    }
    if (authReady && activeTab === 'settings' && session?.user?.role === UserRole.ADMIN) {
      fetchFineSettings()
    }
  }, [authReady, activeTab, fetchPaymentHistory, session])

  const fetchFineSettings = async () => {
    try {
      setLoadingSettings(true)
      const response = await fetch('/api/system-settings', {
        credentials: 'include',
      })
      if (response.ok) {
        const data = await response.json()
        setFineSettings(data.data.fines)
      }
    } catch (error) {
      await notify.error('Error', 'Failed to load fine settings')
    } finally {
      setLoadingSettings(false)
    }
  }

  const handleSaveFineSettings = async () => {
    try {
      setSavingSettings(true)
      const response = await fetch('/api/system-settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ fines: fineSettings }),
      })
      if (response.ok) {
        await notify.success('Success', 'Fine settings saved successfully')
      } else {
        const errorData = await response.json()
        await notify.error('Error', errorData.error || 'Failed to save settings')
      }
    } catch (error) {
      await notify.error('Error', 'Network error occurred while saving settings')
    } finally {
      setSavingSettings(false)
    }
  }

  const handleFineSettingChange = (field: string, value: string) => {
    const numValue = parseFloat(value) || 0
    setFineSettings((prev) => ({
      ...prev,
      [field]: numValue,
    }))
  }

  const handleRefresh = () => {
    fetchOverdueData()
    if (activeTab === 'history') {
      fetchPaymentHistory()
    }
  }

  const filteredBooks = overdueData?.overdue_books?.filter(book => {
    const matchesSearch = 
      book.book.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (book.user?.full_name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (book.user?.account_id || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      book.book.book_author.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (book.department?.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (book.office?.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (book.borrower_representative || '').toLowerCase().includes(searchTerm.toLowerCase())

    const matchesFilter = 
      filterType === 'all' ||
      (filterType === 'student' && book.user?.user_type === 'STUDENT') ||
      (filterType === 'employee' && book.user?.user_type === 'EMPLOYEE') ||
      (filterType === 'critical' && book.days_overdue > 30)

    return matchesSearch && matchesFilter
  }) || []

  const filteredLockers = overdueData?.overdue_lockers?.filter(locker => {
    const matchesSearch = 
      locker.locker.locker_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
      locker.user.full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      locker.user.account_id.toLowerCase().includes(searchTerm.toLowerCase())

    const matchesFilter = 
      filterType === 'all' ||
      (filterType === 'student' && locker.user.user_type === 'STUDENT') ||
      (filterType === 'employee' && locker.user.user_type === 'EMPLOYEE') ||
      (filterType === 'critical' && locker.days_used > 7)

    return matchesSearch && matchesFilter
  }) || []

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
            <div>
              <h1 className="text-xl font-semibold text-gray-800">
                Overdue Management
              </h1>
              <p className="text-sm text-gray-600 mt-1">
                Monitor and manage overdue books and locker usage
              </p>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setShowNotificationModal(true)}
                disabled={loading || !overdueData || (
                  overdueData.summary.total_overdue_books === 0 && 
                  overdueData.summary.total_overdue_lockers === 0
                )}
                className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-md text-sm font-medium transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                title="Send overdue notification emails"
              >
                <i className="fas fa-envelope"></i>
                Send Notifications
              </button>
              <button
                onClick={() => router.push('/user-penalties')}
                className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-md text-sm font-medium transition-colors flex items-center gap-2"
              >
                <i className="fas fa-user-circle"></i>
                User Penalty Summary
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      {overdueData && (
        <div className="px-6 py-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            <div className="bg-white p-4 rounded-lg shadow-sm border">
              <div className="text-2xl font-bold text-red-600">
                {overdueData.summary.total_overdue_books}
              </div>
              <div className="text-sm text-gray-600">Overdue Books</div>
            </div>
            <div className="bg-white p-4 rounded-lg shadow-sm border">
              <div className="text-2xl font-bold text-orange-600">
                {overdueData.summary.total_overdue_lockers}
              </div>
              <div className="text-sm text-gray-600">Overdue Lockers</div>
            </div>
            <div className="bg-white p-4 rounded-lg shadow-sm border">
              <div className="text-2xl font-bold text-red-600">
                ₱{overdueData.summary.total_book_penalties.toFixed(2)}
              </div>
              <div className="text-sm text-gray-600">Book Penalties</div>
            </div>
            <div className="bg-white p-4 rounded-lg shadow-sm border">
              <div className="text-2xl font-bold text-orange-600">
                ₱{overdueData.summary.total_locker_penalties.toFixed(2)}
              </div>
              <div className="text-sm text-gray-600">Locker Penalties</div>
            </div>
          </div>
        </div>
      )}

      {/* Content */}
      <div className="px-6 py-4">
        {/* Tabs */}
        <div className="border-b border-gray-200 mb-6">
          <nav className="-mb-px flex space-x-8">
            <button
              onClick={() => setActiveTab('books')}
              className={`py-2 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'books'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              Overdue Books ({filteredBooks.length})
            </button>
            <button
              onClick={() => setActiveTab('lockers')}
              className={`py-2 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'lockers'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              Overdue Lockers ({filteredLockers.length})
            </button>
            <button
              onClick={() => setActiveTab('history')}
              className={`py-2 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'history'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              Payment History ({paymentHistory.length})
            </button>
            {session?.user?.role === UserRole.ADMIN && (
              <button
                onClick={() => setActiveTab('settings')}
                className={`py-2 px-1 border-b-2 font-medium text-sm ${
                  activeTab === 'settings'
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                <i className="fas fa-cog mr-1"></i>
                Fine Settings
              </button>
            )}
          </nav>
        </div>

        {/* Filters and Search */}
        <div className="mb-6 space-y-4">
          <div className="flex flex-col lg:flex-row gap-4">
            <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Filter by Type</label>
                <select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="all">All Users</option>
                  <option value="student">Students</option>
                  <option value="employee">Employees</option>
                  <option value="critical">Critical (Books: 30+ days, Lockers: 7+ days)</option>
                </select>
              </div>
            </div>

            <div className="lg:w-80">
              <label className="block text-sm font-medium text-gray-700 mb-1">Search</label>
              <input
                type="text"
                placeholder="Search by name, ID, book title, locker number..."
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* Content based on active tab */}
        {loading && activeTab !== 'history' && activeTab !== 'settings' ? (
          <div className="p-8 text-center">
            <div className="text-gray-500">Loading overdue data...</div>
          </div>
        ) : (
          <>
            {activeTab === 'books' && (
              <OverdueBooksTable 
                books={filteredBooks}
                onRefresh={handleRefresh}
                userEmail={session?.user?.email}
              />
            )}
            {activeTab === 'lockers' && (
              <OverdueLockerTable 
                lockers={filteredLockers}
                onRefresh={handleRefresh}
                userEmail={session?.user?.email}
              />
            )}
            {activeTab === 'history' && (
              <div className="bg-white rounded-lg shadow-sm border overflow-hidden">
                {loadingHistory ? (
                  <div className="p-8 text-center">
                    <div className="text-gray-500">Loading payment history...</div>
                  </div>
                ) : paymentHistory.length === 0 ? (
                  <div className="p-8 text-center">
                    <div className="text-gray-500">No payment records found</div>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">User</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Type</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Item</th>
                          <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Penalty</th>
                          <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Paid</th>
                          <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Balance</th>
                          <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {paymentHistory.map((record) => (
                          <tr key={record.settlement_id} className="hover:bg-gray-50">
                            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">
                              {new Date(record.created_at).toLocaleDateString()}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <div className="text-sm font-medium text-gray-900">{record.user.full_name}</div>
                              <div className="text-xs text-gray-500">{record.user.account_id}</div>
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
                                record.transaction_type === 'BOOK' ? 'bg-purple-100 text-purple-800' : 'bg-blue-100 text-blue-800'
                              }`}>
                                {record.transaction_type}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-sm text-gray-900">
                              {record.transaction_type === 'BOOK' 
                                ? record.transaction_details.book_title 
                                : `Locker #${record.transaction_details.locker_number}`}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap text-sm text-right text-gray-900">
                              ₱{record.penalty_amount.toFixed(2)}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap text-sm text-right text-green-600 font-medium">
                              ₱{record.amount_paid.toFixed(2)}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap text-sm text-right text-red-600 font-medium">
                              ₱{record.remaining_balance.toFixed(2)}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap text-center">
                              <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
                                record.status === 'SETTLED' ? 'bg-green-100 text-green-800' :
                                record.status === 'PARTIAL' ? 'bg-yellow-100 text-yellow-800' :
                                'bg-red-100 text-red-800'
                              }`}>
                                {record.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
            {activeTab === 'settings' && session?.user?.role === UserRole.ADMIN && (
              <div className="bg-white rounded-lg shadow-sm border">
                {loadingSettings ? (
                  <div className="p-8 text-center">
                    <div className="text-gray-500">Loading fine settings...</div>
                  </div>
                ) : (
                  <div className="p-6">
                    <div className="mb-6">
                      <h3 className="text-lg font-semibold text-gray-800 mb-2">
                        Fine System Configuration
                      </h3>
                      <p className="text-sm text-gray-600">
                        Configure fine rates for books and lockers, grace periods, and maximum fine amounts.
                      </p>
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
                      <div>
                        <label className="block text-sm font-medium mb-2 text-gray-700">
                          Book Fine per Day (₱)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={fineSettings.book_fine_per_day}
                          onChange={(e) => handleFineSettingChange('book_fine_per_day', e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium mb-2 text-gray-700">
                          Max Book Fine (₱)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={fineSettings.max_book_fine}
                          onChange={(e) => handleFineSettingChange('max_book_fine', e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium mb-2 text-gray-700">
                          Book Grace Period (days)
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={fineSettings.grace_period_days}
                          onChange={(e) => handleFineSettingChange('grace_period_days', e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium mb-2 text-gray-700">
                          Locker Fine per Hour (₱)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={fineSettings.locker_fine_per_hour}
                          onChange={(e) => handleFineSettingChange('locker_fine_per_hour', e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium mb-2 text-gray-700">
                          Max Locker Fine (₱)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={fineSettings.max_locker_fine}
                          onChange={(e) => handleFineSettingChange('max_locker_fine', e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium mb-2 text-gray-700">
                          Locker Grace Period (hours)
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={fineSettings.grace_period_hours}
                          onChange={(e) => handleFineSettingChange('grace_period_hours', e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                    </div>
                    
                    <div className="bg-blue-50 border border-blue-200 p-4 rounded-lg mb-6">
                      <h4 className="font-medium text-gray-900 mb-2">
                        <i className="fas fa-info-circle text-blue-600 mr-2"></i>
                        Current Fine Structure:
                      </h4>
                      <div className="text-sm text-gray-700 space-y-1">
                        <p>
                          <strong>Books:</strong> ₱{fineSettings.book_fine_per_day}/day after {fineSettings.grace_period_days} day(s) grace period (Max: ₱{fineSettings.max_book_fine})
                        </p>
                        <p>
                          <strong>Lockers:</strong> ₱{fineSettings.locker_fine_per_hour}/hour after {fineSettings.grace_period_hours} hour(s) grace period (Max: ₱{fineSettings.max_locker_fine})
                        </p>
                      </div>
                    </div>
                    
                    <div className="flex justify-end">
                      <button
                        onClick={handleSaveFineSettings}
                        disabled={savingSettings}
                        className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-md text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                      >
                        {savingSettings ? (
                          <>
                            <i className="fas fa-spinner fa-spin"></i>
                            Saving...
                          </>
                        ) : (
                          <>
                            <i className="fas fa-save"></i>
                            Save Settings
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Notification Modal */}
      <SendOverdueNotificationModal
        isOpen={showNotificationModal}
        onClose={() => {
          setShowNotificationModal(false)
          handleRefresh() // Refresh data after sending notifications
        }}
        overdueBooks={overdueData?.overdue_books || []}
        overdueLockers={overdueData?.overdue_lockers || []}
        userEmail={session?.user?.email || null}
      />
    </>
  )
}
