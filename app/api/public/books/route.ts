import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const search = searchParams.get("search") || ""
  const category = searchParams.get("category") || ""
  const limit = parseInt(searchParams.get("limit") || "50", 10)
  const page = parseInt(searchParams.get("page") || "1", 10)

  try {
    // Build where conditions - show books that are available or have copies available
    const whereConditions: any = {
      AND: [
        {
          OR: [
            { status: 'AVAILABLE' },
            { copies_available: { gt: 0 } }
          ]
        },
        { archived_at: null } // Exclude archived books
      ]
    }

    // Category filter (by category name)
    if (category) {
      whereConditions.AND.push({
        category: {
          name: {
            contains: category
          }
        }
      })
    }

    // Search functionality (search in title, authors, category)
    if (search) {
      whereConditions.AND.push({
        OR: [
          {
            title: {
              contains: search
            }
          },
          {
            authors: {
              some: {
                name: {
                  contains: search
                }
              }
            }
          },
          {
            category: {
              name: {
                contains: search
              }
            }
          }
        ]
      })
    }

    // Calculate skip for pagination
    const skip = (page - 1) * limit

    

    // Fetch available books from the book table
    const booksRaw = await prisma.book.findMany({
      where: whereConditions,
      select: {
        book_id: true,
        title: true,
        subtitle: true,
        status: true,
        isbn: true,
        publisher: true,
        year_published: true,
        copies_available: true,
        copies_total: true,
        description: true,
        summary: true,
        material_type: true,
        location: true,
        authors: {
          select: {
            name: true
          },
          orderBy: {
            display_order: 'asc'
          }
        },
        category: {
          select: {
            name: true
          }
        },
        section: {
          select: {
            name: true
          }
        }
      },
      orderBy: [
        {
          title: 'asc'
        }
      ],
      skip: skip,
      take: limit
    })

    // Map to expected format
    const books = booksRaw.map(book => ({
      book_id: book.book_id,
      title: book.title,
      subtitle: book.subtitle,
      book_author: book.authors.map(a => a.name).join(', ') || 'Unknown Author',
      authors: book.authors.map(a => a.name),
      category: book.category?.name || 'Uncategorized',
      section: book.section?.name,
      status: book.status,
      isbn: book.isbn,
      publisher: book.publisher,
      year_published: book.year_published,
      copies_available: book.copies_available,
      copies_total: book.copies_total,
      description: book.description,
      summary: book.summary,
      material_type: book.material_type,
      location: book.location
    }))

    // Get total count for pagination
    const totalCount = await prisma.book.count({
      where: whereConditions
    })

    // Get available categories for filtering
    const categoriesData = await prisma.bookCategory.findMany({
      where: {
        books: {
          some: {
            AND: [
              {
                OR: [
                  { status: 'AVAILABLE' },
                  { copies_available: { gt: 0 } }
                ]
              },
              { archived_at: null }
            ]
          }
        }
      },
      select: {
        name: true
      },
      orderBy: {
        name: 'asc'
      }
    })

    // Calculate pagination info
    const totalPages = Math.ceil(totalCount / limit)
    const hasMore = page < totalPages

    

    return NextResponse.json({
      success: true,
      books: books,
      categories: categoriesData.map(c => c.name),
      pagination: {
        page,
        limit,
        totalCount,
        totalPages,
        hasMore
      }
    })

  } catch (error) {
    return NextResponse.json(
      { error: "Internal server error", details: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    )
  }
}
