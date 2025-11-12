import { NextRequest } from 'next/server'
import { UserRole, UserType, CreateBookData } from '@/types'
import { withAuth, createSuccessResponse, getSearchParams, withValidation } from '@/lib/api-utils'
import { bookService } from '@/lib/services/book.service'
import { validateCreateBook } from '@/lib/validations'
import { withDuplicatePreventionByBody, withDatabaseDuplicateCheck } from '@/lib/duplicate-prevention'
import { prisma } from '@/lib/prisma'

export const GET = withAuth(
  async (req: NextRequest, session) => {
    const filters = getSearchParams(req)
    // Cast userType to correct enum type  
    const typedFilters = {
      ...filters,
      userType: filters.userType as UserType | undefined
    }
    const result = await bookService.getBooks(typedFilters)
    
    if (!result.success) {
      throw new Error(result.error)
    }
    
    return createSuccessResponse(result.data)
  },
  [UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.STAFF, UserRole.USER]
)

export const POST = withAuth(
  withDuplicatePreventionByBody(
    async (req: NextRequest, session: any) => {
      const handler = withValidation(
        req,
        validateCreateBook,
        async (req, data: CreateBookData) => {
          // Additional database-level duplicate check for ISBN
          if (data.isbn) {
            const existingBook = await prisma.book.findFirst({
              where: { isbn: data.isbn }
            })
            
            if (existingBook) {
              throw new Error('A book with this ISBN already exists')
            }
          }

          const result = await bookService.createBook(
            data,
            parseInt(session.user.id),
            session.user.role as UserRole
          )
          
          if (!result.success) {
            throw new Error(result.error)
          }
          
          return createSuccessResponse(result.data, result.message, 201)
        }
      )
      return await handler()
    },
    {
      ttl: 10000, // 10 seconds prevention window for book creation
      keyFields: ['title', 'book_author', 'isbn'] // Key fields for duplicate detection
    }
  ),
  [UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.STAFF]
)