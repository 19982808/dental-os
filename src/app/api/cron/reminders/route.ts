// ============================================================
// CRON JOB — Automated Reminders
// Vercel Cron calls this every hour
// Configure in vercel.json
// ============================================================
import { NextRequest, NextResponse } from 'next/server'
import { sendDailyReminders, sendTwoHourReminders, sendBalanceReminders } from '@/lib/notifications'

export async function GET(request: NextRequest) {
  // Verify this is called by Vercel Cron (not publicly accessible)
  const authHeader = request.headers.get('authorization')
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const now = new Date()
  const hour = now.getHours()
  const results: Record<string, unknown> = { timestamp: now.toISOString() }

  // 8am: Send 24h reminders for tomorrow's appointments
  if (hour === 8) {
    results.daily_reminders = await sendDailyReminders()
  }

  // Every hour: Send 2h before appointment reminders
  results.two_hour_reminders = await sendTwoHourReminders()

  // 9am Monday: Send outstanding balance reminders
  if (hour === 9 && now.getDay() === 1) {
    results.balance_reminders = await sendBalanceReminders()
  }

  console.log('Cron results:', JSON.stringify(results))
  return NextResponse.json({ success: true, results })
}
