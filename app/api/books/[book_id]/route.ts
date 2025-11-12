import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { UserRole, UpdateBookData } from '@/types'
import { createSuccessResponse, validateId, withValidation } from '@/lib/api-utils'
import { bookService } from '@/lib/services/book.service'

export async function GET(req: NextRequest, { params }: { params: Promise<{ book_id: string }> }) {
  const session = await getServerSession(authOptions)
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const role = session.user.role as UserRole
  if (![UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.STAFF, UserRole.USER].includes(role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const resolvedParams = await params
  const bookId = validateId(resolvedParams.book_id, 'Book ID')
  const result = await bookService.getBookById(bookId)
  if (!result.success) {
    return NextResponse.json({ error: result.error }, { status: 500 })
  }
  return createSuccessResponse(result.data)
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ book_id: string }> }) {
  const session = await getServerSession(authOptions)
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const role = session.user.role as UserRole
  const allowedRoles: UserRole[] = [UserRole.ADMIN, UserRole.STAFF]
  if (!allowedRoles.includes(role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const resolvedParams = await params
  const bookId = validateId(resolvedParams.book_id, 'Book ID')
  const handler = withValidation(
    req,
    () => ({ isValid: true, errors: [] }),
    async (req, data) => {
      const result = await bookService.updateBook(
        bookId,
        data as UpdateBookData,
        parseInt(session.user.id),
        session.user.role as UserRole
      )
      if (!result.success) {
        return NextResponse.json({ error: result.error }, { status: 500 })
      }
      return createSuccessResponse(result.data, result.message)
    }
  )
  return await handler()
}
