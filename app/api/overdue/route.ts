import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import jwt from 'jsonwebtoken'

export async function GET(request: NextRequest) {
  try {
    let currentUserRole: string | null = null
    let isAuthenticated = false

    // Try NextAuth session first
    const session = await getServerSession(authOptions)
    
    if (session?.user?.username) {
      try {
        const userAccount = await prisma.userAccount.findUnique({
          where: {
            username: session.user.username,
            is_active: true
          }
        })
        
        if (userAccount) {
          currentUserRole = userAccount.role
          isAuthenticated = true
        }
      } catch (dbError) {
        console.error('Database error during session lookup:', dbError)
      }
    }

    // If no session, try JWT token from cookies
    if (!isAuthenticated) {
      const token = request.cookies.get('token')?.value
      
      if (token) {
        try {
          const decoded = jwt.verify(token, process.env.JWT_SECRET!) as any
          const userId = decoded.userId

          const userAccount = await prisma.userAccount.findUnique({
            where: { id: userId, is_active: true }
          })

          if (userAccount) {
            currentUserRole = userAccount.role
            isAuthenticated = true
          }
        } catch (jwtError) {
          console.warn('JWT verification failed:', jwtError)
        }
      }
    }

    if (!isAuthenticated || !currentUserRole) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 })
    }

    // Check permissions - Only ADMIN and STAFF can view overdue items
    if (!['ADMIN', 'STAFF', 'SUPER_ADMIN'].includes(currentUserRole)) {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 })
    }

    const { searchParams } = new URL(request.url)
    const type = searchParams.get('type') || 'all' // 'books', 'lockers', or 'all'

    const currentDate = new Date()
    const response: any = {}

    // Fetch fine settings from system config
    const fineSettings = await prisma.systemConfig.findMany({
      where: {
        key: {
          in: ['book_fine_per_day', 'locker_fine_per_hour', 'max_book_fine', 'max_locker_fine', 'grace_period_days', 'grace_period_hours']
        }
      }
    })

    const bookFinePerDay = parseFloat(fineSettings.find(s => s.key === 'book_fine_per_day')?.value || '5')
    const lockerFinePerHour = parseFloat(fineSettings.find(s => s.key === 'locker_fine_per_hour')?.value || '20')
    const maxBookFine = parseFloat(fineSettings.find(s => s.key === 'max_book_fine')?.value || '100')
    const maxLockerFine = parseFloat(fineSettings.find(s => s.key === 'max_locker_fine')?.value || '500')
    const gracePeriodDays = parseInt(fineSettings.find(s => s.key === 'grace_period_days')?.value || '3')
    const gracePeriodHours = parseInt(fineSettings.find(s => s.key === 'grace_period_hours')?.value || '2')

    // Fetch overdue books (including returned books with unpaid penalties)
    if (type === 'books' || type === 'all') {
      // Get all overdue settlement records (both settled and unsettled)
      const overdueSettlements = await prisma.overdueSettlement.findMany({
        where: {
          transaction_type: 'BOOK',
          status: { in: ['PENDING', 'PARTIAL'] } // Only show unpaid or partially paid
        },
        include: {
          user: {
            select: {
              user_id: true,
              full_name: true,
              email: true,
              user_type: true,
              department_ref: { select: { name: true } },
              program: { select: { name: true } },
              contact_number: true,
              account_id: true
            }
          }
        }
      })

      // Get corresponding transactions
      const overdueBooks = await prisma.bookTransaction.findMany({
        where: {
          OR: [
            // Unreturned overdue books
            {
              due_date: { lt: currentDate },
              return_date: null
            },
            // Returned books with unpaid penalties
            {
              transaction_id: {
                in: overdueSettlements.map(s => s.transaction_id)
              }
            }
          ]
        },
        include: {
          book: {
            select: {
              title: true,
              category: true,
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
              full_name: true,
              email: true,
              user_type: true,
              department_ref: {
                select: { name: true }
              },
              program: {
                select: { name: true }
              },
              contact_number: true,
              account_id: true
            }
          },
          department: {
            select: {
              department_id: true,
              name: true
            }
          },
          office: {
            select: {
              office_id: true,
              name: true
            }
          }
        },
        orderBy: {
          due_date: 'asc' // Oldest overdue first
        }
      })

      // Get settlement status for all overdue books
      const settlementStatuses = await prisma.overdueSettlement.findMany({
        where: {
          transaction_type: 'BOOK',
          transaction_id: {
            in: overdueBooks.map(book => book.transaction_id)
          }
        }
      })

      const settlementMap = new Map(
        settlementStatuses.map(s => [s.transaction_id, s])
      )

      // Calculate days overdue and penalty for each book
      const overdueBooksWithCalculations = overdueBooks.map(transaction => {
        const dueDate = transaction.due_date ? new Date(transaction.due_date) : null
        const returnDate = transaction.return_date ? new Date(transaction.return_date) : null
        
        // Calculate days overdue (up to return date if returned, otherwise current date)
        const endDate = returnDate || currentDate
        const totalDaysOverdue = dueDate ? Math.floor(
          (endDate.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24)
        ) : 0
        
        // Days overdue should not subtract grace period - grace period is already applied when setting due_date
        const daysOverdue = Math.max(0, totalDaysOverdue)
        
        // Calculate penalty with max fine cap
        const calculatedPenalty = Math.min(
          Math.max(Number(transaction.penalty), daysOverdue * bookFinePerDay),
          maxBookFine
        )
        
        const settlement = settlementMap.get(transaction.transaction_id)
        
        // Transform authors array to string for frontend
        const bookData = {
          ...transaction.book,
          book_author: transaction.book.authors && transaction.book.authors.length > 0
            ? transaction.book.authors[0].name
            : 'Unknown Author'
        }
        
        return {
          ...transaction,
          book: bookData,
          days_overdue: Math.max(0, totalDaysOverdue),
          calculated_penalty: calculatedPenalty,
          settlement_status: settlement?.status || 'PENDING',
          settlement_id: settlement?.settlement_id || null,
          amount_paid: settlement ? Number(settlement.amount_paid) : 0,
          remaining_balance: settlement ? Number(settlement.remaining_balance) : calculatedPenalty,
          is_returned: !!returnDate,
          return_date: returnDate
        }
      })

      response.overdue_books = overdueBooksWithCalculations
    }

    // Fetch overdue lockers
    if (type === 'lockers' || type === 'all') {
      // First, get all locker settlements with pending or partial status
      const lockerOverdueSettlements = await prisma.overdueSettlement.findMany({
        where: {
          transaction_type: 'LOCKER',
          status: { in: ['PENDING', 'PARTIAL'] }
        }
      })

      // Build the OR conditions for the query
      const lockerWhereConditions: any[] = [
        // Active lockers (might be overdue)
        { return_time: null }
      ]

      // Only add the returned lockers condition if there are settlements
      if (lockerOverdueSettlements.length > 0) {
        lockerWhereConditions.push({
          transaction_id: {
            in: lockerOverdueSettlements.map(s => s.transaction_id)
          }
        })
      }

      // Fetch locker transactions that are either:
      // 1. Active (not returned) and overdue, OR
      // 2. Returned but have pending settlements
      const allLockerTransactions = await prisma.lockerTransaction.findMany({
        where: {
          OR: lockerWhereConditions
        },
        include: {
          locker: {
            select: {
              locker_number: true,
              status: true
            }
          },
          user: {
            select: {
              user_id: true,
              full_name: true,
              email: true,
              user_type: true,
              department_ref: {
                select: { name: true }
              },
              program: {
                select: { name: true }
              },
              contact_number: true,
              account_id: true
            }
          }
        },
        orderBy: {
          borrow_time: 'asc' // Oldest usage first
        }
      })

      // Filter for overdues: past 2 hours free use or past due_time OR has pending settlement
      const overdueLockers = allLockerTransactions.filter(locker => {
        const borrowTime = new Date(locker.borrow_time)
        const dueTime = locker.due_time ? new Date(locker.due_time) : null
        const returnTime = locker.return_time ? new Date(locker.return_time) : null
        
        // If returned with pending settlement, always include it
        if (returnTime) {
          const hasPendingSettlement = lockerOverdueSettlements.some(
            s => s.transaction_id === locker.transaction_id
          )
          if (hasPendingSettlement) {
            return true
          }
          // If returned but no settlement, it's not overdue
          return false
        }
        
        // For active lockers, check if overdue
        if (!returnTime) {
          if (dueTime) {
            // If due_time exists (with extensions), check if past due_time
            return currentDate > dueTime
          } else {
            // No due_time, check if past grace period free use
            const graceHoursMs = gracePeriodHours * 60 * 60 * 1000
            const freeUseEndTime = new Date(borrowTime.getTime() + graceHoursMs)
            return currentDate > freeUseEndTime
          }
        }
        
        return false
      })

      // Get settlement status for all overdue lockers
      const lockerSettlementStatuses = overdueLockers.length > 0 
        ? await prisma.overdueSettlement.findMany({
            where: {
              transaction_type: 'LOCKER',
              transaction_id: {
                in: overdueLockers.map(locker => locker.transaction_id)
              }
            }
          })
        : []

      const lockerSettlementMap = new Map(
        lockerSettlementStatuses.map(s => [s.transaction_id, s])
      )

      // Calculate hours overdue and penalty for each locker
      const overdueLockerWithCalculations = overdueLockers.map(transaction => {
        const borrowTime = new Date(transaction.borrow_time)
        const dueTime = transaction.due_time ? new Date(transaction.due_time) : null
        const returnTime = transaction.return_time ? new Date(transaction.return_time) : null
        
        // Calculate time used (up to return time if returned, otherwise current time)
        const endTime = returnTime || currentDate
        const timeUsedMs = endTime.getTime() - borrowTime.getTime()
        const hoursUsed = timeUsedMs / (1000 * 60 * 60)
        
        // Calculate hours overdue and penalty (using system settings)
        let hoursOverdue = 0
        let calculatedPenalty = 0
        
        if (dueTime) {
          // If due_time exists (with extensions), calculate overdue from due_time
          const exceededMs = endTime.getTime() - dueTime.getTime()
          if (exceededMs > 0) {
            hoursOverdue = exceededMs / (1000 * 60 * 60)
            calculatedPenalty = Math.min(
              Math.ceil(hoursOverdue) * lockerFinePerHour,
              maxLockerFine
            )
          }
        } else {
          // No due_time, so due_time is implicitly borrow_time + grace_period
          const implicitDueTime = new Date(borrowTime.getTime() + (gracePeriodHours * 60 * 60 * 1000))
          const exceededMs = endTime.getTime() - implicitDueTime.getTime()
          if (exceededMs > 0) {
            hoursOverdue = exceededMs / (1000 * 60 * 60)
            calculatedPenalty = Math.min(
              Math.ceil(hoursOverdue) * lockerFinePerHour,
              maxLockerFine
            )
          }
        }
        
        const settlement = lockerSettlementMap.get(transaction.transaction_id)
        
        return {
          ...transaction,
          hours_used: Math.floor(hoursUsed * 10) / 10, // Round to 1 decimal
          days_used: Math.floor(hoursUsed / 24), // Calculate days for display
          hours_overdue: Math.floor(hoursOverdue * 10) / 10,
          calculated_penalty: Math.max(calculatedPenalty, Number(transaction.penalty)),
          settlement_status: settlement?.status || 'PENDING',
          settlement_id: settlement?.settlement_id || null,
          amount_paid: settlement ? Number(settlement.amount_paid) : 0,
          remaining_balance: settlement ? Number(settlement.remaining_balance) : calculatedPenalty,
          is_returned: !!returnTime,
          return_time: returnTime
        }
      })

      response.overdue_lockers = overdueLockerWithCalculations
    }

    // Add summary statistics
    response.summary = {
      total_overdue_books: response.overdue_books?.length || 0,
      total_overdue_lockers: response.overdue_lockers?.length || 0,
      total_book_penalties: response.overdue_books?.reduce((sum: number, book: any) => sum + book.remaining_balance, 0) || 0,
      total_locker_penalties: response.overdue_lockers?.reduce((sum: number, locker: any) => sum + locker.remaining_balance, 0) || 0
    }

    // Add cache control headers
    const responseObj = NextResponse.json(response)
    responseObj.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate')
    responseObj.headers.set('Pragma', 'no-cache')
    responseObj.headers.set('Expires', '0')

    return responseObj
    
  } catch (error) {
    console.error('Error fetching overdue items:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
