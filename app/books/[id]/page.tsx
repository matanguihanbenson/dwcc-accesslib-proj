'use client'

import React, { useEffect, useState } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { useSession } from 'next-auth/react'
import Link from 'next/link'
import { notify } from '@/lib/notification'

interface Book {
  book_id: number
  title: string
  book_author: string
  status: 'AVAILABLE' | 'BORROWED' | 'MISSING' | 'DAMAGED'
  category?: { name: string } | string
  created_at?: string
  updated_at?: string
}

interface BorrowTransaction {
  transaction_id: number
  borrow_date?: string
  return_date?: string
  due_date?: string
  penalty: number
  book_id: number
  user?: {
    full_name: string
    account_id: string
  }
}

export default function BookDetailsPage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const params = useParams()
  const bookId = params.id as string

  const [authReady, setAuthReady] = useState(false)
  const [loading, setLoading] = useState(true)
  const [book, setBook] = useState<Book | null>(null)
  const [recentTransactions, setRecentTransactions] = useState<BorrowTransaction[]>([])

  useEffect(() => {
    const checkAuth = async () => {
      if (status === 'loading') return
      if (status === 'authenticated' && session?.user) {
        setAuthReady(true)
      } else {
        try {
          const res = await fetch('/api/users/profile', { credentials: 'include' })
          if (res.ok) {
            setAuthReady(true)
          } else {
            router.push('/login')
          }
        } catch {
          router.push('/login')
        }
      }
    }
    checkAuth()
  }, [session, status, router])

  useEffect(() => {
    if (!authReady || !bookId) return
    ;(async () => {
      try {
        setLoading(true)
        // Fetch book details
        const res = await fetch(`/api/books/${bookId}`, { credentials: 'include' })
        if (!res.ok) {
          const j = await res.json().catch(() => ({}))
          await notify.error('Error', j.error || 'Failed to fetch book details')
          router.back()
          return
        }
        const data = await res.json()
        const b = Array.isArray(data) ? data[0] : (data.data || data)
        setBook(b)

        // Fetch recent transactions and filter by book id (client-side)
        const trxRes = await fetch('/api/borrowing-transactions', { credentials: 'include' })
        if (trxRes.ok) {
          const trxData = await trxRes.json()
          const list: BorrowTransaction[] = Array.isArray(trxData)
            ? trxData
            : (trxData.data?.data || trxData.data || [])
          const filtered = list
            .filter((t) => (t as any).book_id === parseInt(bookId))
            .sort((a, b) => new Date(b.borrow_date || b.return_date || '').getTime() - new Date(a.borrow_date || a.return_date || '').getTime())
            .slice(0, 5)
          setRecentTransactions(filtered)
        }
      } catch {
        await notify.error('Error', 'Network error occurred')
      } finally {
        setLoading(false)
      }
    })()
  }, [authReady, bookId, router])

  const formatDate = (d?: string) => (d ? new Date(d).toLocaleString() : '—')

  const getStatusBadgeColor = (status: string) => {
    switch (status) {
      case 'AVAILABLE':
        return 'bg-green-100 text-green-800'
      case 'BORROWED':
        return 'bg-blue-100 text-blue-800'
      case 'MISSING':
        return 'bg-red-100 text-red-800'
      case 'DAMAGED':
        return 'bg-orange-100 text-orange-800'
      default:
        return 'bg-gray-100 text-gray-800'
    }
  }

  if (!authReady) return null
  if (loading) {
    return (
      <div className="px-6 py-4">
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-2"></div>
            <div className="text-sm text-gray-600">Loading book details...</div>
          </div>
        </div>
      </div>
    )
  }

  if (!book) {
    return (
      <div className="px-6 py-4">
        <div className="text-center py-12 text-gray-600">Book not found</div>
      </div>
    )
  }

  const categoryName = typeof book.category === 'string' ? book.category : (book.category?.name || '—')

  return (
    <>
      {/* Header */}
      <div className="bg-white shadow-sm border-b">
        <div className="px-6 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <button onClick={() => router.back()} className="text-gray-600 hover:text-gray-900 transition-colors">
                <i className="fas fa-arrow-left text-lg"></i>
              </button>
              <div>
                <h1 className="text-xl font-semibold text-gray-800">Book Details</h1>
                <nav className="flex items-center space-x-2 text-sm text-gray-500 mt-1">
                  <span>Books</span>
                  <i className="fas fa-chevron-right text-xs"></i>
                  <span className="text-gray-900 font-medium">{book.title}</span>
                </nav>
              </div>
            </div>
            <Link href={`/books/${book.book_id}/edit`} className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-md text-sm font-medium transition-colors">
              <i className="fas fa-edit mr-2"></i>
              Edit Book
            </Link>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="px-6 py-4">
        <div className="max-w-5xl mx-auto">
          <div className="bg-white shadow-md rounded-lg overflow-hidden">
            <div className="px-6 py-4 bg-gray-50 border-b border-gray-200">
              <div className="flex items-center">
                <div className="flex-shrink-0 h-16 w-16">
                  <div className="h-16 w-16 rounded bg-blue-500 flex items-center justify-center">
                    <i className="fas fa-book text-white text-2xl"></i>
                  </div>
                </div>
                <div className="ml-6">
                  <h2 className="text-2xl font-bold text-gray-900">{book.title}</h2>
                  <p className="text-sm text-gray-600">by {book.book_author}</p>
                  <div className="flex items-center space-x-2 mt-2">
                    <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-gray-100 text-gray-800">{categoryName}</span>
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusBadgeColor(book.status)}`}>{book.status}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="px-6 py-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">Book Information</h3>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-sm font-medium text-gray-700">Title</label>
                      <p className="mt-1 text-sm text-gray-900">{book.title}</p>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700">Author</label>
                      <p className="mt-1 text-sm text-gray-900">{book.book_author}</p>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700">Category</label>
                      <p className="mt-1 text-sm text-gray-900">{categoryName}</p>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700">Status</label>
                      <p className="mt-1 text-sm text-gray-900">{book.status}</p>
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">System Information</h3>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-sm font-medium text-gray-700">Created At</label>
                      <p className="mt-1 text-sm text-gray-900">{formatDate(book.created_at)}</p>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700">Last Updated</label>
                      <p className="mt-1 text-sm text-gray-900">{formatDate(book.updated_at)}</p>
                    </div>
                  </div>
                </div>

              </div>

              {/* Recent Transactions moved to previous copies section position */}
              <div className="mt-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Recent Transactions</h3>
                {recentTransactions.length === 0 ? (
                  <div className="text-sm text-gray-500">No recent transactions</div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">User</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Borrowed</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Due</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Returned</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Penalty</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {recentTransactions.map((t) => (
                          <tr key={t.transaction_id}>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{t.user?.full_name || '—'} ({t.user?.account_id || '—'})</td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{formatDate(t.borrow_date)}</td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{formatDate(t.due_date)}</td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{formatDate(t.return_date)}</td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{t.penalty || 0}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}


