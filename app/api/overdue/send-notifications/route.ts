import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { UserRole } from '@/types'
import { sendEmail, formatEmailContent } from '@/lib/email'

// POST /api/overdue/send-notifications - Send overdue notification emails
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Only ADMIN and STAFF can send notifications
    if (!['ADMIN', 'STAFF', 'SUPER_ADMIN'].includes(session.user.role)) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    const body = await request.json()
    const { 
      email_subject,
      email_content,
      user_ids, // Array of user IDs to send to
      notification_type // 'BOOK' or 'LOCKER' or 'ALL'
    } = body

    // Use SMTP_USER instead of sender_email from request
    const senderEmail = process.env.SMTP_USER || 'matanguihanmarkbenson@gmail.com'

    if (!email_subject || !email_content || !user_ids || !Array.isArray(user_ids)) {
      return NextResponse.json({ 
        error: 'email_subject, email_content, and user_ids are required' 
      }, { status: 400 })
    }

    if (user_ids.length === 0) {
      return NextResponse.json({ 
        error: 'No users selected to send notifications' 
      }, { status: 400 })
    }

    // Fetch users with their penalty details
    const users = await prisma.user.findMany({
      where: {
        user_id: { in: user_ids.map(id => parseInt(id)) }
      },
      select: {
        user_id: true,
        full_name: true,
        email: true,
        account_id: true,
        user_type: true
      }
    })

    const results = {
      total: users.length,
      sent: 0,
      failed: 0,
      errors: [] as string[]
    }

    // In a production environment, you would integrate with an email service like:
    // - Nodemailer (SMTP)
    // - SendGrid
    // - Amazon SES
    // - Resend
    // For now, we'll log the notifications and create in-app notifications

    for (const user of users) {
      try {
        if (!user.email) {
          results.failed++
          results.errors.push(`User ${user.full_name} (${user.account_id}) has no email`)
          console.log(`⚠️ Skipping ${user.full_name} - No email address`)
          continue
        }

        console.log(`\n📧 Attempting to send email to: ${user.email}`)
        console.log(`   User: ${user.full_name} (${user.account_id})`)
        console.log(`   Subject: ${email_subject}`)

        // Create in-app notification
        await prisma.notificationLog.create({
          data: {
            user_id: user.user_id,
            type: notification_type === 'BOOK' ? 'BOOK_OVERDUE' : 
                  notification_type === 'LOCKER' ? 'LOCKER_OVERDUE' : 'SYSTEM_ALERT',
            title: email_subject,
            message: email_content,
            status: 'QUEUED',
            metadata: JSON.stringify({
              sender_email: senderEmail,
              sent_by: session.user.id,
              sent_by_role: session.user.role,
              sent_at: new Date().toISOString()
            })
          }
        })
        console.log(`   ✓ In-app notification created`)

        // Send actual email using nodemailer
        console.log(`   → Calling email service...`)
        const emailResult = await sendEmail({
          from: senderEmail,
          to: user.email,
          subject: email_subject,
          html: formatEmailContent(email_content),
          attachments: [{
            filename: 'logo-dwcc.png',
            path: './public/logo-dwcc.png',
            cid: 'dwcc-logo' // Content ID for embedding in HTML
          }]
        })

        console.log(`   ← Email service response:`, emailResult)

        if (emailResult.success) {
          // Update notification status to SENT
          await prisma.notificationLog.updateMany({
            where: {
              user_id: user.user_id,
              title: email_subject,
              status: 'QUEUED'
            },
            data: {
              status: 'SENT',
              metadata: JSON.stringify({
                sender_email: senderEmail,
                sent_by: session.user.id,
                sent_by_role: session.user.role,
                sent_at: new Date().toISOString(),
                message_id: emailResult.messageId
              })
            }
          })

          console.log(`✅ Email sent successfully to ${user.email}`)
          results.sent++
        } else {
          // Mark notification as FAILED
          await prisma.notificationLog.updateMany({
            where: {
              user_id: user.user_id,
              title: email_subject,
              status: 'QUEUED'
            },
            data: {
              status: 'FAILED',
              metadata: JSON.stringify({
                sender_email: senderEmail,
                sent_by: session.user.id,
                sent_by_role: session.user.role,
                error: emailResult.error
              })
            }
          })

          results.failed++
          results.errors.push(`Failed for ${user.full_name}: ${emailResult.error}`)
          console.error(`❌ Failed to send email to ${user.email}:`, emailResult.error)
        }
      } catch (error) {
        console.error(`❌ Exception for user ${user.user_id}:`, error)
        results.failed++
        results.errors.push(`Exception for ${user.full_name}: ${error instanceof Error ? error.message : 'Unknown error'}`)
      }
    }

    // Log the action
    try {
      const currentUser = await prisma.userAccount.findUnique({
        where: { username: session.user.username },
        include: { user: true }
      })

      if (currentUser?.user) {
        await prisma.reportLog.create({
          data: {
            generated_by: currentUser.user.user_id,
            module: 'SYSTEM',
            title: `Overdue Notifications Sent (${notification_type})`,
            parameters: JSON.stringify({
              action: 'SEND_OVERDUE_NOTIFICATIONS',
              description: `Sent ${results.sent} overdue notification emails (${notification_type}). Failed: ${results.failed}`,
              sender_email: senderEmail,
              subject: email_subject,
              user_count: users.length,
              sent_count: results.sent,
              failed_count: results.failed,
              errors: results.errors
            })
          }
        })
      }
    } catch (logError) {
      console.error('Failed to log notification action:', logError)
    }

    console.log('\n📊 FINAL RESULTS:')
    console.log('   Total users:', results.total)
    console.log('   Sent successfully:', results.sent)
    console.log('   Failed:', results.failed)
    if (results.errors.length > 0) {
      console.log('   Errors:', results.errors)
    }

    return NextResponse.json({
      success: true,
      message: `Notifications sent to ${results.sent} user(s). ${results.failed} failed.`,
      data: results
    }, {
      headers: {
        'Cache-Control': 'no-store'
      }
    })
  } catch (error) {
    console.error('Error sending overdue notifications:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    )
  }
}

