import { NextRequest } from 'next/server'
import { UserRole } from '@/types'
import { withAuth, createSuccessResponse, createErrorResponse, validateId, getUserIdFromSession } from '@/lib/api-utils'
import { bookService } from '@/lib/services/book.service'
import { validateDate } from '@/lib/validations'

interface RouteParams {
  params: { book_id: string }
}

export const POST = withAuth(
  async (req: NextRequest, session) => {
    // Extract book_id from the URL
    const url = new URL(req.url)
    const bookIdParam = url.pathname.split('/')[3] // /api/books/[book_id]/borrow
    const bookId = validateId(bookIdParam, 'Book ID')
    
    const body = await req.json()
    const errors: string[] = []
    
    if (!body.user_id) {
      errors.push('User ID is required')
    } else if (isNaN(parseInt(body.user_id))) {
      errors.push('Invalid User ID')
    }
    
    if (!body.due_date) {
      errors.push('Due date is required')
    } else {
      const dateError = validateDate(body.due_date)
      if (dateError) errors.push(dateError)
    }
    
    if (errors.length > 0) {
      return createErrorResponse(errors.join(', '), 400, 'VALIDATION_ERROR')
    }

    // Get the correct user_id from session
    const processedByUserId = await getUserIdFromSession(session)
    
    if (!processedByUserId) {
      return createErrorResponse('Unable to identify user from session', 401, 'SESSION_ERROR')
    }

    const result = await bookService.borrowBook(
      bookId,
      parseInt(body.user_id),
      new Date(body.due_date),
      processedByUserId,
      session.user.role
    )
    
    if (!result.success) {
      throw new Error(result.error)
    }
    
    return createSuccessResponse(result.data, result.message, 201)
  },
  [UserRole.ADMIN, UserRole.STAFF]
)
