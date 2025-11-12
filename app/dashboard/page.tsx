'use client'

import { useSession } from 'next-auth/react'
import { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { LoadingScreen } from '@/components/ui/loading-spinner'
import { UserRole } from '@/types'
import AdminView from '@/components/dashboard/AdminView'
import { LineChart, BarChart, PieChart } from '@/components/charts'

export default function DashboardPage() {
  const { data: session, status } = useSession()
  const [isMounted, setIsMounted] = useState(false)
  const [recentActivities, setRecentActivities] = useState<any[]>([])
  const [loadingActivities, setLoadingActivities] = useState(true)
  const [dashboardStats, setDashboardStats] = useState<any>(null)
  const [loadingStats, setLoadingStats] = useState(true)
  
  // Staff dashboard specific state with initial fallback data
  const [todayEntryLogs, setTodayEntryLogs] = useState<any[]>([])
  const [recentLockerTransactions, setRecentLockerTransactions] = useState<any[]>([])
  const [activeBorrows, setActiveBorrows] = useState<any[]>([])
  const [overdueAlerts, setOverdueAlerts] = useState<any[]>([])
  const [usageChartData, setUsageChartData] = useState<any[]>(() => {
    // Initialize with empty data for the last 7 days to prevent chart loading issues
    return Array.from({ length: 7 }, (_, i) => {
      const date = new Date()
      date.setDate(date.getDate() - (6 - i))
      return {
        name: date.toLocaleDateString('en-US', { weekday: 'short' }),
        entries: 0,
        books: 0,
        lockers: 0
      }
    })
  })
  const [loadingStaffData, setLoadingStaffData] = useState(false) // Changed to false for background loading
  const [staffAnalytics, setStaffAnalytics] = useState<any>(null)
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)
  const [isRefreshing, setIsRefreshing] = useState(false)

  // Set mounted state after initial render to prevent flashing
  useEffect(() => {
    // Mark as mounted immediately - session check is handled by middleware
    setIsMounted(true)
  }, [])

  // Fetch recent system-related activities
  useEffect(() => {
    if (status !== 'loading' && session) {
    const fetchRecentActivities = async () => {
      try {
        setLoadingActivities(true)
        const response = await fetch('/api/activity-logs?limit=3&action=SYSTEM_CONFIG,USER_CREATE,USER_UPDATE,BOOK_ADD,BOOK_UPDATE,DEPARTMENT_CREATE,PROGRAM_CREATE')
        if (response.ok) {
          const data = await response.json()
          setRecentActivities(data.logs || [])
        }
      } catch (error) {
        console.error('Error fetching recent activities:', error)
      } finally {
        setLoadingActivities(false)
      }
    }

    fetchRecentActivities()
    }
  }, [status, session])

  // Fetch role-based dashboard statistics
  useEffect(() => {
    if (status !== 'loading' && session) {
      const fetchDashboardStats = async () => {
        try {
          setLoadingStats(true)
          const response = await fetch('/api/dashboard/stats', {
            cache: 'no-store',
            headers: {
              'Cache-Control': 'no-cache',
              'Pragma': 'no-cache'
            }
          })
          if (response.ok) {
            const data = await response.json()
            console.log('Dashboard stats loaded:', data) // Debug log
            setDashboardStats(data)
          } else {
            console.error('Failed to fetch dashboard stats:', response.status, response.statusText)
          }
        } catch (error) {
          console.error('Error fetching dashboard stats:', error)
        } finally {
          setLoadingStats(false)
        }
      }

      fetchDashboardStats()
    }
  }, [status, session])

  // Fetch staff-specific data
  useEffect(() => {
    const userRole = session?.user?.role as UserRole
    if (userRole === UserRole.STAFF) {
      const fetchStaffData = async (showRefreshIndicator = false) => {
        try {
          if (showRefreshIndicator) setIsRefreshing(true)
          
          // Fetch real analytics data for chart
          const analyticsResponse = await fetch('/api/dashboard/staff-analytics', {
            credentials: 'include',
            headers: {
              'Cache-Control': 'no-cache, no-store, must-revalidate',
              'Pragma': 'no-cache',
              'Expires': '0'
            }
          })
          if (analyticsResponse.ok) {
            const analyticsData = await analyticsResponse.json()
            console.log('Staff Analytics Data:', analyticsData) // Debug log
            setUsageChartData(analyticsData.usageChartData || [])
            setStaffAnalytics(analyticsData)
          }
          
          // Fetch other data in parallel without blocking the UI
          const [entryLogsResponse, lockersResponse, borrowsResponse, overdueResponse] = await Promise.all([
            fetch('/api/entry-logs?limit=10&include_user=true', {
              credentials: 'include',
              headers: {
                'Cache-Control': 'no-cache, no-store, must-revalidate',
                'Pragma': 'no-cache',
                'Expires': '0'
              }
            }),
            fetch('/api/lockers/recent-transactions?limit=10'),
            fetch('/api/borrowing-transactions?status=ACTIVE&limit=10'),
            fetch('/api/overdue')
          ])

          // Process responses
          if (entryLogsResponse.ok) {
            const entryData = await entryLogsResponse.json()
            setTodayEntryLogs(entryData?.data?.logs || entryData?.logs || [])
          }

          if (lockersResponse.ok) {
            const lockerData = await lockersResponse.json()
            setRecentLockerTransactions(lockerData?.transactions || [])
          }

          if (borrowsResponse.ok) {
            const borrowData = await borrowsResponse.json()
            console.log('Active Borrows API Response:', borrowData) // Debug log
            setActiveBorrows(borrowData?.data || [])
          } else {
            console.error('Failed to fetch active borrows:', borrowsResponse.status, borrowsResponse.statusText)
          }

          if (overdueResponse.ok) {
            const overdueData = await overdueResponse.json()
            console.log('Overdue API Response:', overdueData) // Debug log
            setOverdueAlerts([...(overdueData?.overdue_books || []), ...(overdueData?.overdue_lockers || [])])
          } else {
            console.error('Failed to fetch overdue items:', overdueResponse.status, overdueResponse.statusText)
          }

        } catch (error) {
          console.error('Error fetching staff data:', error)
          // Set empty arrays to prevent UI crashes
          if (!usageChartData.length) setUsageChartData([])
          if (!todayEntryLogs.length) setTodayEntryLogs([])
          if (!recentLockerTransactions.length) setRecentLockerTransactions([])
          if (!activeBorrows.length) setActiveBorrows([])
          if (!overdueAlerts.length) setOverdueAlerts([])
        } finally {
          setLoadingStaffData(false)
          setIsRefreshing(false)
          setLastUpdated(new Date())
        }
      }

      // Initial load
      fetchStaffData()
      
      // Auto-refresh every 5 minutes for real-time updates
      const refreshInterval = setInterval(() => fetchStaffData(false), 5 * 60 * 1000)
      
      // Manual refresh function
      const manualRefresh = () => fetchStaffData(true)
      
      return () => {
        clearInterval(refreshInterval)
      }
    }
  }, [session])

  // Show loading only if session is truly loading (not if just mounting)
  if (status === 'loading') {
    return <LoadingScreen message="Loading dashboard..." />
  }

  // If no session after loading, middleware will handle redirect
  if (!session) {
    return <LoadingScreen message="Redirecting..." />
  }

  const userRole = session.user.role as UserRole

  // Define role-based quick actions
  const getQuickActions = () => {
    switch (userRole) {
      case UserRole.SUPER_ADMIN:
        return [
          { icon: 'fa-user-shield', text: 'Add Admin', color: 'blue', href: '/users/register-admin' },
          { icon: 'fa-user-plus', text: 'Register User', color: 'green', href: '/library-users/add' },
          { icon: 'fa-history', text: 'System Logs', color: 'purple', href: '/activity-logs' },
          { icon: 'fa-cogs', text: 'System Settings', color: 'orange', href: '/admin/settings' }
        ]
      case UserRole.ADMIN:
        return [
          { icon: 'fa-user-tie', text: 'Add Staff', color: 'blue', href: '/users/register' },
          { icon: 'fa-id-card', text: 'Library Users', color: 'green', href: '/library-users' },
          { icon: 'fa-exclamation-triangle', text: 'Overdue Items', color: 'red', href: '/overdue' },
          { icon: 'fa-chart-bar', text: 'Reports', color: 'orange', href: '/reports' }
        ]
      case UserRole.STAFF:
        return [
          { icon: 'fa-book-medical', text: 'Add Book', color: 'green', href: '/books/add' },
          { icon: 'fa-door-open', text: 'Entry Monitoring', color: 'purple', href: '/entry-monitoring' },
          { icon: 'fa-lock', text: 'Lockers', color: 'blue', href: '/lockers' },
          { icon: 'fa-history', text: 'My Activity', color: 'orange', href: '/activity-logs' }
        ]
      default:
        return [
          { icon: 'fa-search', text: 'Browse Books', color: 'green', href: '/browse' },
          { icon: 'fa-user', text: 'My Profile', color: 'blue', href: '/profile' },
          { icon: 'fa-history', text: 'My Activity', color: 'purple', href: '/activity-logs' },
          { icon: 'fa-question-circle', text: 'Help', color: 'orange', href: '/help' }
        ]
    }
  }

  const quickActions = getQuickActions()

  // Define role-based summary cards
  const getSummaryCards = () => {

    switch (userRole) {
      case UserRole.SUPER_ADMIN:
        return [
          {
            title: "Total Users",
            value: dashboardStats?.totalUsers || 0,
            icon: "fa-users",
            color: "blue",
            description: "Registered users"
          },
          {
            title: "Admin Accounts",
            value: dashboardStats?.adminAccounts || 0,
            icon: "fa-user-shield",
            color: "purple",
            description: "System administrators"
          },
          {
            title: "Departments",
            value: dashboardStats?.totalDepartments || 0,
            icon: "fa-building",
            color: "green",
            description: "Active departments"
          },
          {
            title: "Programs",
            value: dashboardStats?.totalPrograms || 0,
            icon: "fa-graduation-cap",
            color: "orange",
            description: "Active programs"
          }
        ]
      case UserRole.ADMIN:
        return [
          {
            title: "Today's Entries",
            value: dashboardStats?.todayEntries || 0,
            icon: "fa-door-open",
            color: "blue",
            description: "Library entries today"
          },
          {
            title: "Locker Usage",
            value: `${dashboardStats?.lockerUsage || 0}/${dashboardStats?.totalLockers || 0}`,
            icon: "fa-lock",
            color: "green", 
            description: `${dashboardStats?.lockerUtilization || 0}% utilized`
          },
          {
            title: "Book Borrowing",
            value: `${dashboardStats?.borrowedBooks || 0}/${dashboardStats?.totalBooks || 0}`,
            icon: "fa-book",
            color: "purple",
            description: `${dashboardStats?.borrowedBooks || 0} borrowed, ${dashboardStats?.pendingBooks || 0} pending`
          },
          {
            title: "Overdue Counts",
            value: dashboardStats?.overdueItems || 0,
            icon: "fa-exclamation-triangle",
            color: "red",
            description: `${dashboardStats?.overdueBooks || 0} books, ${dashboardStats?.overdueLockers || 0} lockers`
          }
        ]
      case UserRole.STAFF:
        return [
          {
            title: "Active Lockers",
            value: dashboardStats?.activeLockers || 0,
            icon: "fa-lock",
            color: "green",
            description: "Currently occupied"
          },
          {
            title: "Borrowed Books",
            value: dashboardStats?.borrowedBooks || 0,
            icon: "fa-book",
            color: "purple",
            description: `${dashboardStats?.borrowedBooks || 0} borrowed, ${dashboardStats?.pendingBooks || 0} pending`
          },
          {
            title: "Today's Entries",
            value: dashboardStats?.todayEntries || 0,
            icon: "fa-door-open",
            color: "blue",
            description: "Library entries today"
          },
          {
            title: "Overdue Items",
            value: dashboardStats?.overdueItems || 0,
            icon: "fa-exclamation-triangle",
            color: "red",
            description: "Items requiring attention"
          }
        ]
      default: // STUDENT or other roles
        return [
          {
            title: "My Borrowed Books",
            value: dashboardStats?.myBorrowedBooks || 0,
            icon: "fa-book",
            color: "blue",
            description: "Books I have borrowed"
          },
          {
            title: "My Locker",
            value: dashboardStats?.myLockerStatus || "None",
            icon: "fa-lock",
            color: "green",
            description: "Current locker status"
          },
          {
            title: "Overdue Items",
            value: dashboardStats?.myOverdueItems || 0,
            icon: "fa-exclamation-triangle",
            color: "red",
            description: "My overdue items"
          },
          {
            title: "Library Visits",
            value: dashboardStats?.myLibraryVisits || 0,
            icon: "fa-door-open",
            color: "purple",
            description: "This month"
          }
        ]
    }
  }

  const summaryCards = getSummaryCards()

  // Helper function to get icon for activity type
  const getActivityIcon = (action: string) => {
    switch (action) {
      case 'USER_CREATE':
      case 'USER_UPDATE':
        return 'fa-user-plus'
      case 'BOOK_ADD':
      case 'BOOK_UPDATE':
        return 'fa-book'
      case 'SYSTEM_CONFIG':
        return 'fa-cogs'
      case 'DEPARTMENT_CREATE':
        return 'fa-building'
      case 'PROGRAM_CREATE':
        return 'fa-graduation-cap'
      default:
        return 'fa-info-circle'
    }
  }

  // Helper function to get color for activity type
  const getActivityColor = (action: string) => {
    switch (action) {
      case 'USER_CREATE':
      case 'USER_UPDATE':
        return 'blue'
      case 'BOOK_ADD':
      case 'BOOK_UPDATE':
        return 'green'
      case 'SYSTEM_CONFIG':
        return 'purple'
      case 'DEPARTMENT_CREATE':
        return 'orange'
      case 'PROGRAM_CREATE':
        return 'indigo'
      default:
        return 'gray'
    }
  }

  // Helper function to format time ago
  const getTimeAgo = (dateString: string) => {
    const date = new Date(dateString)
    const now = new Date()
    const diffInMinutes = Math.floor((now.getTime() - date.getTime()) / (1000 * 60))
    
    if (diffInMinutes < 1) return 'Just now'
    if (diffInMinutes < 60) return `${diffInMinutes}m ago`
    if (diffInMinutes < 1440) return `${Math.floor(diffInMinutes / 60)}h ago`
    return `${Math.floor(diffInMinutes / 1440)}d ago`
  }

  // Helper function to format time
  const formatTime = (dateString: string) => {
    return new Date(dateString).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    })
  }

  // Helper function to format date
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric'
    })
  }

  // Render the AdminView for ADMIN users with detailed analytics
  if (userRole === UserRole.ADMIN) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Admin Dashboard</h1>
            <p className="text-gray-600 mt-1">
              Welcome back, {session.user.name}
            </p>
          </div>
          <Badge variant="outline">
            {userRole.replace('_', ' ')}
          </Badge>
        </div>

        {/* Summary Cards for ADMIN */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {loadingStats ? (
            Array(4).fill(null).map((_, index) => (
              <Card key={index}>
                <CardHeader className="text-center pb-2">
                  <CardTitle className="text-sm font-medium">Loading...</CardTitle>
                  <div className="animate-pulse bg-gray-200 h-6 w-6 rounded mx-auto mt-2" />
                </CardHeader>
                <CardContent className="text-center">
                  <div className="animate-pulse bg-gray-200 h-8 w-16 rounded mx-auto" />
                </CardContent>
              </Card>
            ))
          ) : (
            summaryCards.map((card, index) => (
              <Card key={index}>
                <CardHeader className="text-center pb-2">
                  <CardTitle className="text-sm font-medium">{card.title}</CardTitle>
                  <i className={`fas ${card.icon} text-${card.color}-600 mx-auto mt-2`} />
                </CardHeader>
                <CardContent className="text-center">
                  <div className="text-2xl font-bold">{card.value}</div>
                  <p className="text-xs text-gray-500 mt-1">{card.description}</p>
                </CardContent>
              </Card>
            ))
          )}
        </div>

        {/* Detailed Analytics View for ADMIN */}
        <AdminView className="mt-6" />
      </div>
    )
  }

  // Enhanced Staff Dashboard
  if (userRole === UserRole.STAFF) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Staff Dashboard</h1>
            <p className="text-gray-600 mt-1">
              Monitor library operations and daily activities
            </p>
            {lastUpdated && (
              <p className="text-xs text-gray-500 mt-1">
                Last updated: {lastUpdated.toLocaleTimeString()}
              </p>
            )}
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={async () => {
                setIsRefreshing(true)
                try {
                  const analyticsResponse = await fetch('/api/dashboard/staff-analytics', {
                    credentials: 'include',
                    headers: {
                      'Cache-Control': 'no-cache, no-store, must-revalidate',
                      'Pragma': 'no-cache',
                      'Expires': '0'
                    }
                  })
                  if (analyticsResponse.ok) {
                    const analyticsData = await analyticsResponse.json()
                    setUsageChartData(analyticsData.usageChartData || [])
                    setStaffAnalytics(analyticsData)
                    setLastUpdated(new Date())
                  }
                } catch (error) {
                  console.error('Refresh error:', error)
                } finally {
                  setIsRefreshing(false)
                }
              }}
              className="px-3 py-1 text-sm bg-blue-50 text-blue-700 rounded-md hover:bg-blue-100 transition-colors disabled:opacity-50"
              disabled={isRefreshing}
            >
              {isRefreshing ? (
                <i className="fas fa-spinner fa-spin mr-1"></i>
              ) : (
                <i className="fas fa-sync-alt mr-1"></i>
              )}
              Refresh
            </button>
            <Badge variant="outline">
              {userRole}
            </Badge>
          </div>
        </div>

        {/* Summary Cards for STAFF */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {loadingStats ? (
            Array(4).fill(null).map((_, index) => (
              <Card key={index}>
                <CardHeader className="text-center pb-2">
                  <CardTitle className="text-sm font-medium">Loading...</CardTitle>
                  <div className="animate-pulse bg-gray-200 h-6 w-6 rounded mx-auto mt-2" />
                </CardHeader>
                <CardContent className="text-center">
                  <div className="animate-pulse bg-gray-200 h-8 w-16 rounded mx-auto" />
                </CardContent>
              </Card>
            ))
          ) : (
            summaryCards.map((card, index) => (
              <Card key={index}>
                <CardHeader className="text-center pb-2">
                  <CardTitle className="text-sm font-medium">{card.title}</CardTitle>
                  <i className={`fas ${card.icon} text-${card.color}-600 mx-auto mt-2`} />
                </CardHeader>
                <CardContent className="text-center">
                  <div className="text-2xl font-bold">{card.value}</div>
                  <p className="text-xs text-gray-500 mt-1">{card.description}</p>
                </CardContent>
              </Card>
            ))
          )}
        </div>

        {/* Quick View Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <i className="fas fa-chart-line text-blue-600"></i>
                Daily Usage Trends (Last 7 Days)
                {staffAnalytics?.summary && (
                  <Badge 
                    variant={staffAnalytics.trends?.entries === 'up' ? 'success' : staffAnalytics.trends?.entries === 'down' ? 'error' : 'outline'}
                    className="ml-2"
                  >
                    {staffAnalytics.summary.currentTrend}
                  </Badge>
                )}
              </CardTitle>
              {staffAnalytics?.summary && (
                <p className="text-sm text-gray-600">
                  Most active day: {staffAnalytics.summary.mostActiveDay} • 
                  Peak hour: {staffAnalytics.todayStats?.peakHour || 'N/A'} • 
                  Weekly total: {staffAnalytics.summary.totalWeeklyActivity} activities
                </p>
              )}
            </CardHeader>
            <CardContent className="p-6">
              <div className="space-y-6">
                <div className="h-80">
                  <LineChart
                    data={usageChartData}
                    lines={[
                      { dataKey: 'entries', stroke: '#3B82F6', name: 'Library Entries' },
                      { dataKey: 'books', stroke: '#10B981', name: 'Books Borrowed' },
                      { dataKey: 'lockers', stroke: '#F59E0B', name: 'Lockers Assigned' }
                    ]}
                    height={280}
                  />
                </div>
                
                {staffAnalytics?.weeklyAverages && (
                  <div className="grid grid-cols-3 gap-4">
                    <div className="p-3 bg-blue-50 border border-blue-100 rounded-lg text-center">
                      <p className="text-xs text-blue-600 font-medium uppercase tracking-wide">Avg Daily Entries</p>
                      <p className="text-2xl font-bold text-blue-800 mt-1">{staffAnalytics.weeklyAverages.entries}</p>
                      <p className="text-xs text-blue-600 mt-1">per day (7-day avg)</p>
                    </div>
                    <div className="p-3 bg-green-50 border border-green-100 rounded-lg text-center">
                      <p className="text-xs text-green-600 font-medium uppercase tracking-wide">Avg Daily Books</p>
                      <p className="text-2xl font-bold text-green-800 mt-1">{staffAnalytics.weeklyAverages.books}</p>
                      <p className="text-xs text-green-600 mt-1">per day (7-day avg)</p>
                    </div>
                    <div className="p-3 bg-orange-50 border border-orange-100 rounded-lg text-center">
                      <p className="text-xs text-orange-600 font-medium uppercase tracking-wide">Avg Daily Lockers</p>
                      <p className="text-2xl font-bold text-orange-800 mt-1">{staffAnalytics.weeklyAverages.lockers}</p>
                      <p className="text-xs text-orange-600 mt-1">per day (7-day avg)</p>
                    </div>
                  </div>
                )}
                
                {!staffAnalytics && (
                  <div className="flex items-center justify-center py-4">
                    <div className="text-center">
                      <div className="animate-pulse bg-gray-200 h-4 w-32 rounded mx-auto mb-2"></div>
                      <p className="text-xs text-gray-500">Loading analytics...</p>
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Alerts and Quick Stats */}
        <div className="grid grid-cols-1 lg:grid-cols-1 gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <i className="fas fa-exclamation-triangle text-red-600"></i>
                Overdue Alerts
                {overdueAlerts.length > 0 && (
                  <Badge variant="error" className="ml-2">
                    {overdueAlerts.length}
                  </Badge>
                )}
              </CardTitle>
              {staffAnalytics?.utilizationRates && (
                <div className="flex gap-4 text-xs text-gray-600">
                  <span>Locker Utilization: {staffAnalytics.utilizationRates.lockers}%</span>
                  <span>Book Circulation: {staffAnalytics.utilizationRates.books}%</span>
                </div>
              )}
            </CardHeader>
            <CardContent>
              <div className="space-y-3 max-h-64 overflow-y-auto">
                {loadingStaffData ? (
                  <div className="flex items-center justify-center py-8">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-red-600"></div>
                  </div>
                ) : overdueAlerts.length > 0 ? (
                  overdueAlerts.map((alert, index) => (
                    <div key={index} className="flex items-center justify-between p-3 bg-red-50 border border-red-200 rounded-lg">
                      <div className="flex items-center gap-3">
                        <i className={`fas ${alert.book ? 'fa-book' : 'fa-lock'} text-red-600`}></i>
                        <div>
                          <p className="text-sm font-medium">
                            {alert.book ? alert.book.title : `Locker #${alert.locker?.locker_number}`}
                          </p>
                          <p className="text-xs text-red-600">
                            {alert.book 
                              ? `Overdue by ${alert.days_overdue} days`
                              : `Used for ${alert.days_used} days`
                            }
                          </p>
                          <p className="text-xs text-gray-500">
                            {alert.user?.full_name || 'Unknown User'}
                          </p>
                        </div>
                      </div>
                      <Badge variant="error" className="text-xs">
                        {alert.book ? 'Book' : 'Locker'}
                      </Badge>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-8">
                    <i className="fas fa-check-circle text-green-600 text-3xl mb-2"></i>
                    <p className="text-sm text-gray-600">No overdue items</p>
                    {staffAnalytics?.summary && (
                      <p className="text-xs text-gray-500 mt-1">
                        Weekly activity: {staffAnalytics.summary.totalWeeklyActivity} transactions
                      </p>
                    )}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Today's Activities */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Today's Entry Logs */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <i className="fas fa-door-open text-blue-600"></i>
                Today's Entry Logs
                <Badge variant="outline">{todayEntryLogs.length}</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3 max-h-64 overflow-y-auto">
                {loadingStaffData ? (
                  <div className="flex items-center justify-center py-8">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
                  </div>
                ) : todayEntryLogs.length > 0 ? (
                  todayEntryLogs.map((log, index) => (
                    <div key={index} className="flex items-center justify-between p-3 bg-blue-50 border border-blue-200 rounded-lg">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                          <i className="fas fa-user text-blue-600 text-sm"></i>
                        </div>
                        <div>
                          <p className="text-sm font-medium">{log.user?.full_name || 'Unknown User'}</p>
                          <p className="text-xs text-gray-600">
                            {formatTime(log.entry_time)} • {log.user?.user_type}
                          </p>
                        </div>
                      </div>
                      <Badge variant={log.exit_time ? "outline" : "success"} className="text-xs">
                        {log.exit_time ? 'Exited' : 'Inside'}
                      </Badge>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-8">
                    <i className="fas fa-door-open text-gray-400 text-3xl mb-2"></i>
                    <p className="text-sm text-gray-600">No entries today</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Recent Locker Transactions */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <i className="fas fa-lock text-green-600"></i>
                Lockers Assigned/Returned
                <Badge variant="outline">{recentLockerTransactions.length}</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3 max-h-64 overflow-y-auto">
                {loadingStaffData ? (
                  <div className="flex items-center justify-center py-8">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-green-600"></div>
                  </div>
                ) : recentLockerTransactions.length > 0 ? (
                  recentLockerTransactions.map((transaction, index) => (
                    <div key={index} className="flex items-center justify-between p-3 bg-green-50 border border-green-200 rounded-lg">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
                          <i className="fas fa-lock text-green-600 text-sm"></i>
                        </div>
                        <div>
                          <p className="text-sm font-medium">Locker #{transaction.locker?.locker_number || 'N/A'}</p>
                          <p className="text-xs text-gray-600">
                            {transaction.user?.full_name || 'Unknown User'}
                          </p>
                        </div>
                      </div>
                      <Badge variant={transaction.return_time ? "outline" : "success"} className="text-xs">
                        {transaction.return_time ? 'Returned' : 'Assigned'}
                      </Badge>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-8">
                    <i className="fas fa-lock text-gray-400 text-3xl mb-2"></i>
                    <p className="text-sm text-gray-600">No locker activity</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Active Book Borrows */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <i className="fas fa-book text-purple-600"></i>
                Active Borrows
                <Badge variant="outline">{activeBorrows.length}</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3 max-h-64 overflow-y-auto">
                {loadingStaffData ? (
                  <div className="flex items-center justify-center py-8">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-purple-600"></div>
                  </div>
                ) : activeBorrows.length > 0 ? (
                  activeBorrows.map((borrow, index) => (
                    <div key={index} className="flex items-center justify-between p-3 bg-purple-50 border border-purple-200 rounded-lg">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-purple-100 rounded-full flex items-center justify-center">
                          <i className="fas fa-book text-purple-600 text-sm"></i>
                        </div>
                        <div>
                          <p className="text-sm font-medium">{borrow.book?.title || 'Unknown Book'}</p>
                          <p className="text-xs text-gray-600">
                            Due: {formatDate(borrow.due_date)}
                          </p>
                        </div>
                      </div>
                      <Badge 
                        variant={new Date(borrow.due_date) < new Date() ? "error" : "success"}
                        className="text-xs"
                      >
                        {new Date(borrow.due_date) < new Date() ? 'Overdue' : 'Active'}
                      </Badge>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-8">
                    <i className="fas fa-book text-gray-400 text-3xl mb-2"></i>
                    <p className="text-sm text-gray-600">No active borrows</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Quick Actions */}
        <Card>
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {quickActions.map((action, index) => (
                <a
                  key={index}
                  href={action.href}
                  className="p-4 text-center border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors block"
                >
                  <i className={`fas ${action.icon} text-${action.color}-600 text-xl mb-2`} />
                  <p className="text-sm font-medium">{action.text}</p>
                </a>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-gray-600 mt-1">
            Welcome back, {session.user.name}
          </p>
        </div>
        <Badge variant="outline">
          {userRole.replace('_', ' ')}
        </Badge>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {loadingStats ? (
          Array(4).fill(null).map((_, index) => (
            <Card key={index}>
              <CardHeader className="text-center pb-2">
                <CardTitle className="text-sm font-medium">Loading...</CardTitle>
                <div className="animate-pulse bg-gray-200 h-6 w-6 rounded mx-auto mt-2" />
              </CardHeader>
              <CardContent className="text-center">
                <div className="animate-pulse bg-gray-200 h-8 w-16 rounded mx-auto" />
              </CardContent>
            </Card>
          ))
        ) : (
          summaryCards.map((card, index) => (
            <Card key={index}>
              <CardHeader className="text-center pb-2">
                <CardTitle className="text-sm font-medium">{card.title}</CardTitle>
                <i className={`fas ${card.icon} text-${card.color}-600 mx-auto mt-2`} />
              </CardHeader>
              <CardContent className="text-center">
                <div className="text-2xl font-bold">{card.value}</div>
                <p className="text-xs text-gray-500 mt-1">{card.description}</p>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {loadingActivities ? (
                <div className="flex items-center justify-center py-4">
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
                </div>
              ) : recentActivities.length > 0 ? (
                recentActivities.map((activity, index) => (
                  <div key={index} className="flex items-center space-x-4">
                    <div className={`w-8 h-8 bg-${getActivityColor(activity.action)}-100 rounded-full flex items-center justify-center`}>
                      <i className={`fas ${getActivityIcon(activity.action)} text-${getActivityColor(activity.action)}-600 text-sm`} />
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-medium">{activity.details}</p>
                      <p className="text-xs text-gray-500">
                        {activity.user?.full_name || 'System'} • {activity.action.replace('_', ' ')}
                      </p>
                    </div>
                    <span className="text-xs text-gray-400">{getTimeAgo(activity.created_at)}</span>
                  </div>
                ))
              ) : (
                <div className="flex items-center space-x-4">
                  <div className="w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center">
                    <i className="fas fa-info-circle text-gray-600 text-sm" />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium">No recent system activity</p>
                    <p className="text-xs text-gray-500">System activities will appear here</p>
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

          <Card>
            <CardHeader>
              <CardTitle>Quick Actions</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4">
                {quickActions.map((action, index) => (
                  <a
                    key={index}
                    href={action.href}
                    className="p-4 text-center border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors block"
                  >
                    <i className={`fas ${action.icon} text-${action.color}-600 text-xl mb-2`} />
                    <p className="text-sm font-medium">{action.text}</p>
                  </a>
                ))}
              </div>
            </CardContent>
          </Card>
      </div>
    </div>
  )
}