import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { prisma } from '@/lib/prisma'
import { UserRole } from '@/types'

export async function GET(req: NextRequest) {
  try {
    const token = await getToken({ req })
    
    if (!token?.role) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      )
    }

    // Only SUPER_ADMIN can view admin accounts
    if (token.role !== 'SUPER_ADMIN') {
      return NextResponse.json(
        { error: 'Insufficient permissions' },
        { status: 403 }
      )
    }

    const adminAccounts = await prisma.userAccount.findMany({
      where: {
        role: 'ADMIN' // Only show ADMIN accounts, not SUPER_ADMIN
      },
      include: {
        user: {
          include: {
            department_ref: {
              select: {
                name: true,
                code: true
              }
            },
            program: {
              select: {
                name: true,
                code: true
              }
            }
          }
        }
      },
      orderBy: [
        { user: { full_name: 'asc' } }
      ]
    })

    // Transform the data to match the expected interface
    const transformedData = adminAccounts.map(account => ({
      id: account.id,
      account_id: account.user?.account_id || account.username,
      role: account.role,
      status: account.is_active ? 'ACTIVE' : 'INACTIVE' as 'ACTIVE' | 'INACTIVE',
      user: {
        full_name: account.user?.full_name || 'Unknown',
        user_type: account.user?.user_type || 'UNKNOWN',
        email: account.user?.email,
        year_level: account.user?.year_level,
        department_ref: account.user?.department_ref,
        program: account.user?.program
      }
    }))

    return NextResponse.json(transformedData)

  } catch (error) {
    console.error('Error fetching admin accounts:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
