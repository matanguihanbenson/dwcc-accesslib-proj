import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

// GET /api/overdue/user-summary/[user_id] - Get all penalties for a specific user
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ user_id: string }> }
) {
  try {
    console.log('User summary - Starting...')
    const session = await getServerSession(authOptions)
    
    console.log('User summary - Session:', { 
      exists: !!session, 
      id: session?.user?.id, 
      role: session?.user?.role 
    })
    
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const resolvedParams = await params
    const userId = parseInt(resolvedParams.user_id)
    
    console.log('User summary - User ID:', userId, 'Valid:', !isNaN(userId))

    // Fetch user information first
    const user = await prisma.user.findUnique({
      where: { user_id: userId },
      select: {
        full_name: true,
        account_id: true,
        email: true,
        user_type: true
      }
    })

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    // Fetch all pending/partial settlements for this user
    const settlements = await prisma.overdueSettlement.findMany({
      where: {
        user_id: userId,
        status: { in: ['PENDING', 'PARTIAL'] }
      },
      orderBy: {
        created_at: 'asc' // Oldest first
      }
    })

    console.log('User summary - Total settlements found:', settlements.length)
    console.log('User summary - Settlement types:', settlements.map(s => ({ id: s.settlement_id, type: s.transaction_type, tx_id: s.transaction_id })))

    // Get transaction details for each settlement
    const bookSettlements = settlements.filter(s => s.transaction_type === 'BOOK')
    const lockerSettlements = settlements.filter(s => s.transaction_type === 'LOCKER')
    
    console.log('User summary - Book settlements:', bookSettlements.length, bookSettlements.map(s => s.transaction_id))
    console.log('User summary - Locker settlements:', lockerSettlements.length, lockerSettlements.map(s => s.transaction_id))

    // Fetch book transactions
    const bookTransactions = bookSettlements.length > 0 ? await prisma.bookTransaction.findMany({
      where: {
        transaction_id: {
          in: bookSettlements.map(s => s.transaction_id)
        }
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
        }
      }
    }) : []
    
    console.log('User summary - Book transactions found:', bookTransactions.length)

    // Fetch locker transactions
    const lockerTransactions = lockerSettlements.length > 0 ? await prisma.lockerTransaction.findMany({
      where: {
        transaction_id: {
          in: lockerSettlements.map(s => s.transaction_id)
        }
      },
      include: {
        locker: {
          select: {
            locker_number: true,
            location: true
          }
        }
      }
    }) : []
    
    console.log('User summary - Locker transactions found:', lockerTransactions.length)

    // Map settlements with transaction details
    const bookPenalties = bookSettlements.map(settlement => {
      const transaction = bookTransactions.find(t => t.transaction_id === settlement.transaction_id)
      return {
        settlement_id: settlement.settlement_id,
        transaction_id: settlement.transaction_id,
        transaction_type: 'BOOK',
        item_name: transaction?.book.title || 'Unknown Book',
        item_author: transaction?.book.authors && transaction.book.authors.length > 0 ? transaction.book.authors[0].name : undefined,
        penalty_amount: Number(settlement.penalty_amount),
        amount_paid: Number(settlement.amount_paid),
        remaining_balance: Number(settlement.remaining_balance),
        status: settlement.status,
        due_date: transaction?.due_date,
        return_date: transaction?.return_date,
        created_at: settlement.created_at
      }
    })

    const lockerPenalties = lockerSettlements.map(settlement => {
      const transaction = lockerTransactions.find(t => t.transaction_id === settlement.transaction_id)
      return {
        settlement_id: settlement.settlement_id,
        transaction_id: settlement.transaction_id,
        transaction_type: 'LOCKER',
        item_name: transaction?.locker.locker_number || 'Unknown Locker',
        item_location: transaction?.locker.location,
        penalty_amount: Number(settlement.penalty_amount),
        amount_paid: Number(settlement.amount_paid),
        remaining_balance: Number(settlement.remaining_balance),
        status: settlement.status,
        borrow_time: transaction?.borrow_time,
        return_time: transaction?.return_time,
        created_at: settlement.created_at
      }
    })

    // Calculate totals
    const totalBookPenalties = bookPenalties.reduce((sum, p) => sum + p.remaining_balance, 0)
    const totalLockerPenalties = lockerPenalties.reduce((sum, p) => sum + p.remaining_balance, 0)
    const totalPenalties = totalBookPenalties + totalLockerPenalties

    console.log('User summary - Final counts:', {
      book_penalties: bookPenalties.length,
      locker_penalties: lockerPenalties.length,
      total_book_amount: totalBookPenalties,
      total_locker_amount: totalLockerPenalties
    })

    return NextResponse.json({
      success: true,
      data: {
        user: user,
        book_penalties: bookPenalties,
        locker_penalties: lockerPenalties,
        summary: {
          total_book_penalties: totalBookPenalties,
          total_locker_penalties: totalLockerPenalties,
          total_penalties: totalPenalties,
          book_count: bookPenalties.length,
          locker_count: lockerPenalties.length,
          total_count: settlements.length
        }
      }
    }, {
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0'
      }
    })
  } catch (error) {
    console.error('Error fetching user penalty summary:', error)
    console.error('Error details:', error instanceof Error ? error.message : String(error))
    console.error('Error stack:', error instanceof Error ? error.stack : 'No stack')
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    )
  }
}

