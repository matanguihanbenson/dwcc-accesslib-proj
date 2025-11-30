'use client'

import React, { useState } from 'react'
import { notify } from '@/lib/notification'
import { Pagination, PaginationControls } from '@/components/ui/pagination'
import PaymentModal from '@/components/modals/PaymentModal'
import SendIndividualNotificationModal from '@/components/modals/SendIndividualNotificationModal'

interface OverdueLocker {
  transaction_id: number
  borrow_time: string
  penalty: number
  hours_used: number
  days_used: number
  calculated_penalty: number
  settlement_status?: 'PENDING' | 'PARTIAL' | 'SETTLED'
  amount_paid?: number
  remaining_balance?: number
  locker: {
    locker_number: string
    status: string
  }
  user: {
    full_name: string
    email: string
    user_type: string
    course?: string
    department?: string
    contact_number?: string
    account_id: string
  }
}

interface OverdueLockerTableProps {
  lockers: OverdueLocker[]
  onRefresh: () => void
  userEmail?: string | null
}

export default function OverdueLockerTable({ lockers, onRefresh, userEmail }: OverdueLockerTableProps) {
  const [processingId, setProcessingId] = useState<number | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage, setItemsPerPage] = useState(25)
  const [filterStatus, setFilterStatus] = useState<'all' | 'PENDING' | 'PARTIAL' | 'SETTLED'>('all')
  const [paymentModal, setPaymentModal] = useState<{
    isOpen: boolean
    item: any
  }>({
    isOpen: false,
    item: null
  })
  const [notificationModal, setNotificationModal] = useState<{
    isOpen: boolean
    locker: any
  }>({
    isOpen: false,
    locker: null
  })

  // Pagination calculations
  const filteredLockers = lockers.filter(locker => {
    if (filterStatus === 'all') return true
    return locker.settlement_status === filterStatus
  })
  
  const totalPages = Math.ceil(filteredLockers.length / itemsPerPage)
  const startIndex = (currentPage - 1) * itemsPerPage
  const endIndex = startIndex + itemsPerPage
  const paginatedLockers = filteredLockers.slice(startIndex, endIndex)

  const handlePageChange = (page: number) => {
    setCurrentPage(page)
  }

  const handleItemsPerPageChange = (newItemsPerPage: number) => {
    setItemsPerPage(newItemsPerPage)
    setCurrentPage(1)
  }

  const formatDateTime = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const formatDuration = (hours: number) => {
    if (hours < 24) {
      return `${hours} hours`
    }
    const days = Math.floor(hours / 24)
    const remainingHours = Math.round((hours % 24) * 10) / 10  // Round to 1 decimal to fix floating point precision
    return `${days}d ${remainingHours}h`
  }

  const getSeverityColor = (daysUsed: number) => {
    if (daysUsed > 14) return 'text-red-700 bg-red-100'
    if (daysUsed > 7) return 'text-red-600 bg-red-50'
    if (daysUsed > 3) return 'text-orange-600 bg-orange-50'
    return 'text-yellow-600 bg-yellow-50'
  }

  const getUserTypeBadge = (userType: string) => {
    const colors = {
      STUDENT: 'bg-blue-100 text-blue-800',
      EMPLOYEE: 'bg-green-100 text-green-800',
      ALUMNI: 'bg-purple-100 text-purple-800',
      GUEST: 'bg-gray-100 text-gray-800'
    }
    return colors[userType as keyof typeof colors] || colors.GUEST
  }

  const getLockerStatusBadge = (status: string) => {
    const colors = {
      AVAILABLE: 'bg-green-100 text-green-800',
      OCCUPIED: 'bg-yellow-100 text-yellow-800',
      DAMAGED: 'bg-red-100 text-red-800',
      MAINTENANCE: 'bg-gray-100 text-gray-800'
    }
    return colors[status as keyof typeof colors] || colors.OCCUPIED
  }

  const getSettlementStatusBadge = (status?: string) => {
    if (!status) return null
    const colors = {
      PENDING: 'bg-red-100 text-red-800',
      PARTIAL: 'bg-yellow-100 text-yellow-800',
      SETTLED: 'bg-green-100 text-green-800'
    }
    return (
      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${colors[status as keyof typeof colors] || colors.PENDING}`}>
        {status === 'PENDING' ? 'Pending Payment' : status === 'PARTIAL' ? 'Partially Paid' : 'Settled'}
      </span>
    )
  }

  const handleSettleOverdue = (locker: OverdueLocker) => {
    setPaymentModal({
      isOpen: true,
      item: locker
    })
  }

  const handlePaymentSubmit = async (amount: number) => {
    if (!paymentModal.item) return

    const locker = paymentModal.item
    const transactionId = locker.transaction_id

    setProcessingId(transactionId)
    try {
      const response = await fetch('/api/overdue/settle', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          transaction_type: 'LOCKER',
          transaction_id: transactionId,
          amount_paid: amount
        })
      })

      if (response.ok) {
        const result = await response.json()
        await notify.success(
          'Payment Processed',
          `Payment of ₱${amount.toFixed(2)} processed. ${result.status === 'SETTLED' ? 'Penalty fully settled!' : `Remaining balance: ₱${result.remaining_balance.toFixed(2)}`}`
        )
        onRefresh()
        setPaymentModal({ isOpen: false, item: null })
      } else {
        const error = await response.json()
        console.error('Payment error:', error)
        await notify.error('Error', error.error || error.message || 'Failed to process payment')
      }
    } catch (error) {
      await notify.error('Error', 'Network error occurred')
    } finally {
      setProcessingId(null)
    }
  }

  const handleSendReminder = (locker: OverdueLocker) => {
    setNotificationModal({
      isOpen: true,
      locker: locker
    })
  }

    const handleForceReturn = async (transactionId: number, lockerNumber: string) => {
    const confirmed = await notify.confirm(
      'Force Return Locker?',
      `This will force return locker ${lockerNumber} and release it for other users. The penalty must still be settled separately. Continue?`
    )

    if (confirmed) {
      setProcessingId(transactionId)
      try {
        const response = await fetch(`/api/lockers/force-return`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ transaction_id: transactionId })
        })

        if (response.ok) {
          await notify.success(
            'Locker Force Returned', 
            `Locker ${lockerNumber} has been forcibly returned and is now available.`
          )
          onRefresh()
        } else {
          const error = await response.json()
          await notify.error('Error', error.message || 'Failed to process force return')
        }
      } catch (error) {
        await notify.error('Error', 'Network error occurred')
      } finally {
        setProcessingId(null)
      }
    }
  }

  if (filteredLockers.length === 0) {
    return (
      <div className="bg-white shadow-md rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="text-sm text-gray-600">
              Settlement Status Filter
            </div>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as any)}
              className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All Overdues</option>
              <option value="PENDING">Pending Payment</option>
              <option value="PARTIAL">Partially Paid</option>
              <option value="SETTLED">Settled</option>
            </select>
          </div>
        </div>
        <div className="p-8 text-center">
          <div className="text-gray-500 mb-2">
            <i className="fas fa-lock text-4xl mb-4"></i>
          </div>
          <div className="text-gray-600">No overdue lockers found for the selected filter</div>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-white shadow-md rounded-lg overflow-hidden">
      {/* Status Filter */}
      <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="text-sm text-gray-600">
            Total: {filteredLockers.length} overdue locker{filteredLockers.length !== 1 ? 's' : ''} 
            {filterStatus !== 'all' && ` (${filterStatus.toLowerCase()})`}
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <label className="text-sm font-medium text-gray-700">Filter by Status:</label>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value as any)}
                className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">All Overdues</option>
                <option value="PENDING">Pending Payment</option>
                <option value="PARTIAL">Partially Paid</option>
                <option value="SETTLED">Settled</option>
              </select>
            </div>
            <PaginationControls
              currentPage={currentPage}
              totalPages={totalPages}
              itemsPerPage={itemsPerPage}
              onPageChange={setCurrentPage}
              onItemsPerPageChange={setItemsPerPage}
            />
          </div>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Locker & User
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Usage Time
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Duration
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Penalty & Settlement
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Contact
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-48">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {paginatedLockers.map((locker) => (
              <tr key={locker.transaction_id} className="hover:bg-gray-50">
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="space-y-2">
                    <div>
                      <div className="text-sm font-medium text-gray-900 flex items-center">
                        <i className="fas fa-lock mr-2"></i>
                        Locker {locker.locker.locker_number}
                      </div>
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getLockerStatusBadge(locker.locker.status)}`}>
                        {locker.locker.status}
                      </span>
                    </div>
                    <div className="border-t pt-2">
                      <div className="text-sm font-medium text-gray-900">{locker.user.full_name}</div>
                      <div className="text-sm text-gray-500">{locker.user.account_id}</div>
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getUserTypeBadge(locker.user.user_type)}`}>
                        {locker.user.user_type}
                      </span>
                    </div>
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="text-sm text-gray-900">
                    <div><strong>Started:</strong> {formatDateTime(locker.borrow_time)}</div>
                    <div className="text-orange-600 text-xs mt-1">
                      <i className="fas fa-clock mr-1"></i>
                      Still in use
                    </div>
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <span className={`inline-flex px-3 py-1 text-sm font-semibold rounded-full ${getSeverityColor(locker.days_used)}`}>
                    {formatDuration(locker.hours_used)}
                  </span>
                  <div className="text-xs text-gray-500 mt-1">
                    ({locker.days_used} days)
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="text-sm">
                    <div className="font-semibold text-red-600">₱{locker.calculated_penalty.toFixed(2)}</div>
                    {locker.penalty !== locker.calculated_penalty && (
                      <div className="text-xs text-gray-500">
                        (Current: ₱{Number(locker.penalty).toFixed(2)})
                      </div>
                    )}
                    <div className="mt-1">
                      {getSettlementStatusBadge(locker.settlement_status)}
                    </div>
                    {locker.settlement_status === 'PARTIAL' && locker.amount_paid && locker.remaining_balance && (
                      <div className="text-xs text-gray-600 mt-1">
                        <div>Paid: ₱{locker.amount_paid.toFixed(2)}</div>
                        <div>Remaining: ₱{locker.remaining_balance.toFixed(2)}</div>
                      </div>
                    )}
                    {locker.settlement_status === 'SETTLED' && locker.amount_paid && (
                      <div className="text-xs text-green-600 mt-1">
                        Total Paid: ₱{locker.amount_paid.toFixed(2)}
                      </div>
                    )}
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="text-sm text-gray-900">
                    {locker.user.email && (
                      <div className="truncate max-w-xs" title={locker.user.email}>
                        <i className="fas fa-envelope mr-1"></i>
                        {locker.user.email}
                      </div>
                    )}
                    {locker.user.contact_number && (
                      <div>
                        <i className="fas fa-phone mr-1"></i>
                        {locker.user.contact_number}
                      </div>
                    )}
                    {(locker.user.course || locker.user.department) && (
                      <div className="text-xs text-gray-500 mt-1">
                        {locker.user.course || locker.user.department}
                      </div>
                    )}
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                  <div className="flex gap-1">
                    {locker.settlement_status !== 'SETTLED' && (
                      <button
                        onClick={() => handleSettleOverdue(locker)}
                        disabled={processingId === locker.transaction_id}
                        className="text-green-600 hover:text-green-900 px-2 py-1 text-sm border border-green-600 hover:bg-green-50 rounded transition-colors disabled:opacity-50"
                        title="Process Payment"
                      >
                        {processingId === locker.transaction_id ? (
                          <i className="fas fa-spinner fa-spin"></i>
                        ) : (
                          <i className="fas fa-dollar-sign"></i>
                        )}
                      </button>
                    )}
                    
                    {locker.user.email && (
                      <button
                        onClick={() => handleSendReminder(locker)}
                        className="text-blue-600 hover:text-blue-900 px-2 py-1 text-sm border border-blue-600 hover:bg-blue-50 rounded transition-colors"
                        title="Send Reminder Email"
                      >
                        <i className="fas fa-envelope"></i>
                      </button>
                    )}

                    {locker.days_used > 7 && (
                      <button
                        onClick={() => handleForceReturn(
                          locker.transaction_id,
                          locker.locker.locker_number
                        )}
                        disabled={processingId === locker.transaction_id}
                        className="text-orange-600 hover:text-orange-900 px-2 py-1 text-sm border border-orange-600 hover:bg-orange-50 rounded transition-colors disabled:opacity-50"
                        title="Force Return Locker (7+ days overdue)"
                      >
                        <i className="fas fa-unlock"></i>
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      
      {/* Pagination Controls */}
      <div className="bg-gray-50 px-6 py-3 border-t">
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={filteredLockers.length}
          itemsPerPage={itemsPerPage}
          onPageChange={setCurrentPage}
        />
      </div>

      {paymentModal.isOpen && paymentModal.item && (
        <PaymentModal
          isOpen={paymentModal.isOpen}
          onClose={() => setPaymentModal({ isOpen: false, item: null })}
          onConfirm={handlePaymentSubmit}
          userName={paymentModal.item.user.full_name}
          penaltyAmount={paymentModal.item.remaining_balance || paymentModal.item.calculated_penalty}
          transactionType="LOCKER"
          remainingBalance={paymentModal.item.remaining_balance}
        />
      )}

      {notificationModal.isOpen && notificationModal.locker && (
        <SendIndividualNotificationModal
          isOpen={notificationModal.isOpen}
          onClose={() => {
            setNotificationModal({ isOpen: false, locker: null })
            onRefresh()
          }}
          user={{
            user_id: notificationModal.locker.user.user_id || 0,
            full_name: notificationModal.locker.user.full_name,
            account_id: notificationModal.locker.user.account_id,
            email: notificationModal.locker.user.email,
            user_type: notificationModal.locker.user.user_type
          }}
          overdueType="LOCKER"
          itemDetails={{
            name: notificationModal.locker.locker.locker_number,
            daysOrHours: notificationModal.locker.hours_used,
            penalty: notificationModal.locker.remaining_balance || notificationModal.locker.calculated_penalty,
            isHours: true
          }}
          senderEmail={userEmail}
        />
      )}
    </div>
  )
}
