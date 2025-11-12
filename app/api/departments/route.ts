import { NextRequest, NextResponse } from 'next/server'
import { UserRole } from '@/types'
import { withAuth, createSuccessResponse, createErrorResponse, getSearchParams } from '@/lib/api-utils'
import { PrismaClient } from '@prisma/client'
import { auditLogger } from '@/lib/audit-logger'
import { withDuplicatePreventionByBody } from '@/lib/duplicate-prevention'

// Create a fresh Prisma client for this API
const apiPrisma = new PrismaClient()

export const GET = async (req: NextRequest) => {
  try {
    console.log('=== DEPARTMENTS API DEBUG ===')
    const filters = getSearchParams(req)
    console.log('Filters:', filters)
    
    const where: any = {}
    
    // Only apply filters if they exist
    if (filters.query && filters.query.trim()) {
      where.OR = [
        { name: { contains: filters.query, mode: 'insensitive' } },
        { code: { contains: filters.query, mode: 'insensitive' } },
        { description: { contains: filters.query, mode: 'insensitive' } },
      ]
    }
    
    // Apply status filter only when explicitly set to true/false
    if (filters.status === 'true') {
      where.is_active = true
    } else if (filters.status === 'false') {
      where.is_active = false
    }
    
    console.log('Where clause:', JSON.stringify(where, null, 2))
    
    // First try a simple count with fresh client
    const totalCount = await apiPrisma.department.count()
    console.log('Total departments in database:', totalCount)
    
    // Try without any filters first
    const allDepartments = await apiPrisma.department.findMany({
      take: 5
    })
    console.log('Sample departments (no filters):', allDepartments.length)
    
    const departments = await apiPrisma.department.findMany({
      where,
      include: {
        programs: {
          select: {
            program_id: true,
            name: true,
            code: true
          }
        }
      },
      orderBy: {
        created_at: 'desc'
      }
    })
    
    console.log('Departments found with filters:', departments.length)
    console.log('First department:', departments[0] || 'None')
    console.log('=== END DEBUG ===')
    
    return createSuccessResponse(departments)
  } catch (error) {
    console.error('Error fetching departments:', error)
    return createErrorResponse('Failed to fetch departments', 500)
  }
}

export const POST = withDuplicatePreventionByBody(
  withAuth(
    async (req: NextRequest, session) => {
      try {
        const data = await req.json()
        
        // Validate required fields
        if (!data.name || !data.code) {
          return NextResponse.json({
            success: false,
            error: 'Name and code are required'
          }, { status: 400 })
        }
        
        // Check if department code already exists
        const existingDepartment = await apiPrisma.department.findFirst({
          where: { code: data.code }
        })
        
        if (existingDepartment) {
          return NextResponse.json({
            success: false,
            error: 'Department code already exists'
          }, { status: 400 })
        }
        
        const department = await apiPrisma.department.create({
          data: {
            name: data.name,
            code: data.code,
            description: data.description || null,
            is_active: true
          },
          include: {
            programs: {
              select: {
                program_id: true,
                name: true,
                code: true
              }
            }
          }
        })
        
        // Log the department creation
        try {
          await auditLogger.logDepartmentCreate(
            parseInt(session.user.id),
            session.user.role as UserRole,
            department.name,
            department.code,
            req
          )
        } catch (auditError) {
          console.error('Failed to log department creation:', auditError)
          // Don't fail the request if audit logging fails
        }
        
        return createSuccessResponse(department, 'Department created successfully', 201)
      } catch (error) {
        console.error('Error creating department:', error)
        return NextResponse.json({
          success: false,
          error: error instanceof Error ? error.message : 'Failed to create department'
        }, { status: 500 })
      }
    },
    [UserRole.SUPER_ADMIN]
  ),
  {
    keyFields: ['name', 'code'],
    ttl: 10000, // 10 seconds for department creation
  }
)
