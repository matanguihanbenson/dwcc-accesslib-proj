import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { UserRole } from '@/types'
import { createSuccessResponse, createErrorResponse } from '@/lib/api-utils'
import { prisma } from '@/lib/prisma'
import { authOptions } from '@/lib/auth'
import { hasPermission } from '@/lib/roles'
import { auditLogger } from '@/lib/audit-logger'

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getServerSession(authOptions)
    if (!session) return createErrorResponse('Unauthorized', 401, 'UNAUTHORIZED')
    if (!hasPermission(session.user.role as UserRole, [UserRole.SUPER_ADMIN, UserRole.ADMIN])) {
      return createErrorResponse('Forbidden', 403, 'FORBIDDEN')
    }

    const resolvedParams = await params
    const id = parseInt(resolvedParams.id)
    if (!id || isNaN(id)) return NextResponse.json({ error: 'Invalid ID' }, { status: 400 })

    const category = await prisma.bookCategory.findUnique({ where: { category_id: id } })
    if (!category) return NextResponse.json({ error: 'Category not found' }, { status: 404 })

    const recentBooks = await prisma.book.findMany({
      where: { category_id: id },
      orderBy: { created_at: 'desc' },
      take: 10,
      select: {
        book_id: true,
        title: true,
        status: true,
        created_at: true,
        authors: {
          select: { name: true },
          orderBy: { display_order: 'asc' },
          take: 1
        }
      }
    })

    return createSuccessResponse({ category, recentBooks })
  } catch (error) {
    console.error('GET /api/book-categories/[id] error:', error)
    return createErrorResponse('Internal server error', 500, 'SERVER_ERROR')
  }
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getServerSession(authOptions)
    if (!session) return createErrorResponse('Unauthorized', 401, 'UNAUTHORIZED')
    if (!hasPermission(session.user.role as UserRole, [UserRole.SUPER_ADMIN, UserRole.ADMIN])) {
      return createErrorResponse('Forbidden', 403, 'FORBIDDEN')
    }

    const resolvedParams = await params
    const id = parseInt(resolvedParams.id)
    if (!id || isNaN(id)) return NextResponse.json({ error: 'Invalid ID' }, { status: 400 })
    const body = await req.json()
    const name = body.name ? String(body.name).trim() : undefined
    const description = body.description !== undefined ? String(body.description) : undefined

    const updated = await prisma.bookCategory.update({ where: { category_id: id }, data: { name, description } })
    try {
      if (session?.user?.id) {
        await auditLogger.logAction(
          parseInt(session.user.id),
          session.user.role as UserRole,
          'UPDATE_CATEGORY',
          `Updated category: ${updated.name} (#${updated.category_id})`,
          req
        )
      }
    } catch {}
    return createSuccessResponse(updated)
  } catch (error) {
    console.error('PUT /api/book-categories/[id] error:', error)
    return createErrorResponse('Internal server error', 500, 'SERVER_ERROR')
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getServerSession(authOptions)
    if (!session) return createErrorResponse('Unauthorized', 401, 'UNAUTHORIZED')
    if (!hasPermission(session.user.role as UserRole, [UserRole.SUPER_ADMIN, UserRole.ADMIN])) {
      return createErrorResponse('Forbidden', 403, 'FORBIDDEN')
    }

    const resolvedParams = await params
    const id = parseInt(resolvedParams.id)
    if (!id || isNaN(id)) return NextResponse.json({ error: 'Invalid ID' }, { status: 400 })
    const deleted = await prisma.bookCategory.delete({ where: { category_id: id } })
    try {
      if (session?.user?.id) {
        await auditLogger.logAction(
          parseInt(session.user.id),
          session.user.role as UserRole,
          'DELETE_CATEGORY',
          `Deleted category: ${deleted.name} (#${deleted.category_id})`,
          _req
        )
      }
    } catch {}
    return createSuccessResponse({ deleted: true })
  } catch (error) {
    console.error('DELETE /api/book-categories/[id] error:', error)
    return createErrorResponse('Internal server error', 500, 'SERVER_ERROR')
  }
}


