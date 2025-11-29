import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { sendTestEmail } from '@/lib/email'

// POST /api/email/test - Test email configuration
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Only ADMIN and SUPER_ADMIN can test emails
    if (!['ADMIN', 'SUPER_ADMIN'].includes(session.user.role)) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    const body = await request.json()
    const { to } = body

    if (!to) {
      return NextResponse.json({ 
        error: 'Recipient email address is required' 
      }, { status: 400 })
    }

    console.log(`📧 Sending test email to: ${to}`)
    const result = await sendTestEmail(to)

    if (result.success) {
      return NextResponse.json({
        success: true,
        message: `Test email sent successfully to ${to}`,
        data: {
          messageId: result.messageId,
          accepted: result.accepted,
          rejected: result.rejected
        }
      })
    } else {
      return NextResponse.json({
        success: false,
        error: result.error || 'Failed to send test email'
      }, { status: 500 })
    }
  } catch (error) {
    console.error('Error in test email endpoint:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    )
  }
}

// GET /api/email/test - Check email configuration
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    if (!['ADMIN', 'SUPER_ADMIN'].includes(session.user.role)) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    const config = {
      smtp_host: process.env.SMTP_HOST || 'smtp.gmail.com',
      smtp_port: process.env.SMTP_PORT || '587',
      smtp_user: process.env.SMTP_USER || 'matanguihanmarkbenson@gmail.com',
      smtp_from: process.env.SMTP_FROM || 'DWCC Library <matanguihanmarkbenson@gmail.com>',
      configured: !!(process.env.SMTP_USER && process.env.SMTP_PASS)
    }

    return NextResponse.json({
      success: true,
      message: 'Email configuration retrieved',
      data: config
    })
  } catch (error) {
    console.error('Error checking email config:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    )
  }
}


