import { NextRequest } from 'next/server'
import { UserRole, UserType, NotificationType } from '@/types'
import { withAuth, createSuccessResponse, getSearchParams, createErrorResponse, getUserIdFromSession } from '@/lib/api-utils'
import { bookService } from '@/lib/services/book.service'
import { prisma } from '@/lib/prisma'
import { NotificationService } from '@/lib/services/notification.service'
import BookStatusManager from '@/lib/book-status-manager'
import { withDuplicatePreventionByBody, withDatabaseDuplicateCheck } from '@/lib/duplicate-prevention'

export const GET = withAuth(
  async (req: NextRequest, session) => {
    const filters = getSearchParams(req)
    // Cast userType to correct enum type
    const typedFilters = {
      ...filters,
      userType: filters.userType as UserType | undefined
    }
    
    // Handle user_id filtering for individual user transaction history
    if (filters.user_id) {
      const userId = parseInt(filters.user_id as string)
      if (!isNaN(userId)) {
        // Custom query for specific user transactions
        const result = await bookService.getUserBookTransactions(userId, typedFilters)
        if (!result.success) {
          throw new Error(result.error)
        }
        return createSuccessResponse(result.data)
      }
    }

    // Enhanced search logic for return page - support multiple search criteria
    if (filters.search && filters.search.trim()) {
      const searchTerm = filters.search.trim()
      const searchType = filters.searchType || 'all'
      
      // Build where clause for flexible search
      const where: any = {
        status: filters.status ? { in: Array.isArray(filters.status) ? filters.status : [filters.status] } : undefined
      }

      // Build search criteria based on search type
      if (searchType === 'isbn') {
        where.book = {
          // Exact match for ISBN (remove mode: 'insensitive' because not supported with equals in Prisma)
          isbn: { equals: searchTerm }
        }
      } else if (searchType === 'title') {
        where.book = {
          title: { contains: searchTerm, mode: 'insensitive' }
        }
      } else if (searchType === 'author') {
        where.book = {
          authors: { some: { name: { contains: searchTerm, mode: 'insensitive' } } }
        }
      } else if (searchType === 'user') {
        where.user = {
          full_name: { contains: searchTerm, mode: 'insensitive' }
        }
      } else if (searchType === 'account_id') {
        where.user = {
          // Exact match for account ID
          account_id: { equals: searchTerm }
        }
      } else {
        // Multi-field search for 'all' type
        where.OR = [
          // Search by ISBN (exact match)
          {
            book: {
              isbn: { equals: searchTerm }
            }
          },
          // Search by book title (partial match)
          {
            book: {
              title: { contains: searchTerm, mode: 'insensitive' }
            }
          },
          // Search by book author (partial match)
          {
            book: {
              authors: { some: { name: { contains: searchTerm, mode: 'insensitive' } } }
            }
          },
          // Search by user full name (partial match)
          {
            user: {
              full_name: { contains: searchTerm, mode: 'insensitive' }
            }
          },
          // Search by user account ID (exact match)
          {
            user: {
              account_id: { equals: searchTerm }
            }
          }
        ]
      }

      const transactions = await prisma.bookTransaction.findMany({
        where,
        include: {
          book: {
            select: {
              book_id: true,
              title: true,
              isbn: true,
              category: {
                select: { name: true }
              },
              authors: {
                select: { name: true },
                orderBy: { display_order: 'asc' },
                take: 1
              }
            }
          },
          user: {
            select: {
              user_id: true,
              account_id: true,
              full_name: true,
              user_type: true
            }
          }
        },
        orderBy: {
          created_at: 'desc'
        }
      })

      return createSuccessResponse(transactions)
    }
    
    // Map optional status query used by UI (PENDING) to underlying filter if needed
    const result = await bookService.getBookTransactions(typedFilters)
    
    if (!result.success) {
      throw new Error(result.error)
    }
    
    return createSuccessResponse(result.data)
  },
  [UserRole.ADMIN, UserRole.STAFF]
)

export const POST = withAuth(
  withDuplicatePreventionByBody(
    async (req: NextRequest, session: any) => {
      try {
        const body = await req.json()
        const { isbn, book_id, user_id, due_date, condition_on_borrow, notes } = body || {}

        if (!user_id || (!isbn && !book_id)) {
          return createErrorResponse('isbn or book_id and user_id are required', 400, 'VALIDATION_ERROR')
        }

        // Find the book first
        const book = await prisma.book.findFirst({
          where: isbn ? { isbn } : { book_id: Number(book_id) }
        })

        if (!book) {
          return createErrorResponse(`Book not found`, 404, 'BOOK_NOT_FOUND')
        }

        // Check for existing pending or active transaction for this user and book
        const existingTransaction = await prisma.bookTransaction.findFirst({
          where: {
            book_id: book.book_id,
            user_id: Number(user_id),
            status: {
              in: ['PENDING_APPROVAL', 'ACTIVE']
            }
          }
        })

        if (existingTransaction) {
          return createErrorResponse('User already has a pending or active transaction for this book', 400, 'DUPLICATE_TRANSACTION')
        }

        // Validate that the user exists
        const userExists = await prisma.user.findUnique({
          where: { user_id: Number(user_id) }
        })

        if (!userExists) {
          return createErrorResponse(`User with ID ${user_id} not found`, 404, 'USER_NOT_FOUND')
        }

        if (userExists.status !== 'ACTIVE') {
          return createErrorResponse(`User account is not active (status: ${userExists.status})`, 400, 'USER_INACTIVE')
        }

        if (!book) {
          return createErrorResponse('Book not found', 404, 'NOT_FOUND')
        }

        // Check if book is available for borrowing using the status manager
        const availability = await BookStatusManager.isBookAvailableForBorrowing(book.book_id)
        
        if (!availability.available) {
          return createErrorResponse(availability.reason || 'Book is not available for borrowing', 400, 'BOOK_NOT_AVAILABLE')
        }

        // Get the correct user_id from session
        const requestedByUserId = await getUserIdFromSession(session)
        
        if (!requestedByUserId) {
          return createErrorResponse('Unable to identify user from session', 401, 'SESSION_ERROR')
        }

        // Create pending approval transaction
        const transaction = await prisma.bookTransaction.create({
          data: {
            book_id: book.book_id,
            user_id: Number(user_id),
            due_date: due_date ? new Date(due_date) : null,
            status: 'PENDING_APPROVAL',
            requested_by: requestedByUserId,
            condition_on_borrow: condition_on_borrow || null,
            notes: notes || null,
          },
          include: {
            book: {
              select: {
                title: true,
                authors: {
                  select: { name: true },
                  orderBy: { display_order: 'asc' },
                  take: 1
                }
              }
            },
            user: {
              select: {
                full_name: true,
                account_id: true
              }
            }
          }
        })

        // Send notifications to all ADMIN and SUPER_ADMIN users
        try {
          const adminUsers = await prisma.userAccount.findMany({
            where: {
              role: { in: ['ADMIN', 'SUPER_ADMIN'] },
              is_active: true
            },
            include: {
              user: {
                select: {
                  user_id: true
                }
              }
            }
          })

          if (adminUsers.length > 0) {
            const notifications = adminUsers.map(admin => ({
              user_id: admin.user.user_id,
              type: NotificationType.PENDING_APPROVAL,
              title: 'New Borrow Request',
              message: `${transaction.user.full_name} (${transaction.user.account_id}) has requested to borrow "${transaction.book.title}"${transaction.book.authors && transaction.book.authors.length > 0 ? ` by ${transaction.book.authors[0].name}` : ''}. Click to review and approve.`,
              metadata: {
                transactionId: transaction.transaction_id,
                bookTitle: transaction.book.title,
                borrowerName: transaction.user.full_name,
                borrowerAccountId: transaction.user.account_id,
                redirectUrl: '/books?tab=pending'
              }
            }))

            const result = await NotificationService.createBulkNotifications(notifications)
            console.log('Admin notifications result:', result)
          } else {
            console.log('No admin users found to notify')
          }
        } catch (notifError) {
          // Log notification error but don't fail the transaction
          console.error('Failed to send admin notifications:', notifError)
        }

        return createSuccessResponse(transaction, 'Borrow request created')
      } catch (error: any) {
        return createErrorResponse(error?.message || 'Failed to create borrow request', 500, 'INTERNAL_ERROR')
      }
    },
    {
      ttl: 15000, // 15 seconds prevention window for borrowing
      keyFields: ['book_id', 'isbn', 'user_id'] // Key fields for duplicate detection
    }
  ),
  [UserRole.STAFF]
)