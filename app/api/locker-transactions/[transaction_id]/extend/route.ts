import { NextRequest, NextResponse } from 'next/server'
import { withAuth, createSuccessResponse, createErrorResponse, validateId } from '@/lib/api-utils'
import { prisma } from '@/lib/prisma'
import { UserRole } from '@/types'
import { AuditService } from '@/lib/services/audit.service'

// PATCH /api/locker-transactions/[transaction_id]/extend - Extend locker time
export const PATCH = withAuth(
  async (req: NextRequest, session: any, { params }: { params: Promise<{ transaction_id: string }> }) => {
    try {
      const resolvedParams = await params
      const transactionId = validateId(resolvedParams.transaction_id, 'Transaction ID')
      const body = await req.json()
      const { hours = 2 } = body // Default 2 hours extension

      // Find transaction
      const transaction = await prisma.lockerTransaction.findUnique({
        where: { transaction_id: transactionId },
        include: {
          locker: true,
          user: {
            select: {
              full_name: true,
              account_id: true
            }
          }
        }
      })

      if (!transaction) {
        return createErrorResponse('Transaction not found', 404)
      }

      if (transaction.return_time) {
        return createErrorResponse('Locker has already been returned', 400)
      }

      // Extend due time
      // If no due_time exists, calculate from borrow_time + 2 hours free period
      const borrowTime = new Date(transaction.borrow_time)
      const currentDueTime = transaction.due_time 
        ? new Date(transaction.due_time) 
        : new Date(borrowTime.getTime() + 2 * 60 * 60 * 1000) // 2 hours free use
      const newDueTime = new Date(currentDueTime.getTime() + hours * 60 * 60 * 1000)

      // Use transaction to update both locker_transaction and delete any pending overdue settlements
      const updated = await prisma.$transaction(async (tx) => {
        // Update the locker transaction with new due time and reset penalty
        const updatedTransaction = await tx.lockerTransaction.update({
          where: { transaction_id: transactionId },
          data: {
            due_time: newDueTime,
            penalty: 0 // Reset penalty since time is extended
          },
          include: {
            locker: true,
            user: {
              select: {
                full_name: true,
                account_id: true
              }
            }
          }
        })

        // Delete any pending overdue settlements for this locker transaction
        await tx.overdueSettlement.deleteMany({
          where: {
            transaction_type: 'LOCKER',
            transaction_id: transactionId,
            status: { in: ['PENDING', 'PARTIAL'] }
          }
        })

        return updatedTransaction
      })

      // Log the action
      await AuditService.logAction(
        parseInt(session.user.id),
        session.user.role as UserRole,
        'EXTEND_LOCKER',
        `Extended locker ${transaction.locker.locker_number} for ${transaction.user.full_name} by ${hours} hours`
      )

      return createSuccessResponse(
        updated,
        `Locker time extended by ${hours} hour(s). New due time: ${newDueTime.toLocaleString()}`
      )
    } catch (error) {
      console.error('Error extending locker time:', error)
      return createErrorResponse('Failed to extend locker time', 500)
    }
  },
  [UserRole.ADMIN, UserRole.STAFF, UserRole.SUPER_ADMIN]
)

