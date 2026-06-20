// ============================================================
// NOTIFICATION SCHEDULER
// Handles automated WhatsApp/SMS reminders for appointments
// Called by a Vercel Cron Job or Supabase Edge Function
// ============================================================

import { createClient } from '@supabase/supabase-js'
import {
  sendAppointmentReminder,
  sendAppointmentConfirmation,
  sendBalanceDueReminder,
} from './whatsapp'
import { smsAppointmentReminder, smsPaymentReceived } from './sms'
import { format, addHours, isWithinInterval, addMinutes } from 'date-fns'

// Use service role for scheduled jobs (server-side only)
function getAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

// ── Send 24-hour appointment reminders ────────────────────────
export async function sendDailyReminders(): Promise<{
  sent: number
  failed: number
  errors: string[]
}> {
  const supabase = getAdminClient()
  const results = { sent: 0, failed: 0, errors: [] as string[] }

  // Get appointments happening between 23h and 25h from now
  const now = new Date()
  const windowStart = addHours(now, 23)
  const windowEnd = addHours(now, 25)

  const { data: appointments, error } = await supabase
    .from('appointments')
    .select(`
      id, scheduled_at, type, status,
      patients ( first_name, last_name, phone ),
      employees ( first_name, last_name )
    `)
    .in('status', ['scheduled', 'confirmed'])
    .gte('scheduled_at', windowStart.toISOString())
    .lte('scheduled_at', windowEnd.toISOString())

  if (error) {
    results.errors.push(`DB error: ${error.message}`)
    return results
  }

  const clinicName = process.env.NEXT_PUBLIC_CLINIC_NAME || 'Dental Clinic'
  const clinicPhone = process.env.CLINIC_PHONE || '0700 000 000'

  for (const apt of appointments || []) {
    const patient = apt.patients as { first_name: string; last_name: string; phone: string }
    const dentist = apt.employees as { first_name: string; last_name: string }

    if (!patient?.phone) continue

    const aptDate = new Date(apt.scheduled_at)
    const dateStr = format(aptDate, 'EEEE, d MMMM yyyy')
    const timeStr = format(aptDate, 'h:mm a')
    const dentistName = `Dr. ${dentist?.last_name || 'Your Dentist'}`

    // Try WhatsApp first, fall back to SMS
    const waResult = await sendAppointmentReminder({
      patient_name: patient.first_name,
      patient_phone: patient.phone,
      appointment_date: dateStr,
      appointment_time: timeStr,
      dentist_name: dentistName,
      procedure_type: apt.type || 'Dental Appointment',
      clinic_name: clinicName,
      clinic_phone: clinicPhone,
    })

    if (waResult.success) {
      results.sent++
      // Log notification
      await supabase.from('notification_log').insert({
        appointment_id: apt.id,
        patient_id: null,
        channel: 'whatsapp',
        type: 'appointment_reminder_24h',
        status: 'sent',
        message_id: waResult.message_id,
      })
    } else {
      // Fallback to SMS
      const smsResult = await smsAppointmentReminder({
        patient_name: patient.first_name,
        patient_phone: patient.phone,
        date: dateStr,
        time: timeStr,
        dentist: dentistName,
        clinic_name: clinicName,
        clinic_phone: clinicPhone,
      })

      if (smsResult.success) {
        results.sent++
        await supabase.from('notification_log').insert({
          appointment_id: apt.id,
          channel: 'sms',
          type: 'appointment_reminder_24h',
          status: 'sent',
          message_id: smsResult.message_id,
        })
      } else {
        results.failed++
        results.errors.push(`Failed for patient ${patient.first_name}: ${smsResult.error}`)
      }
    }
  }

  return results
}

// ── Send 2-hour reminder ───────────────────────────────────────
export async function sendTwoHourReminders(): Promise<{ sent: number; failed: number }> {
  const supabase = getAdminClient()
  const results = { sent: 0, failed: 0 }

  const now = new Date()
  const windowStart = addHours(now, 1).setMinutes(55)
  const windowEnd = addHours(now, 2).setMinutes(5)

  const { data: appointments } = await supabase
    .from('appointments')
    .select(`
      id, scheduled_at, type,
      patients ( first_name, phone ),
      employees ( last_name )
    `)
    .in('status', ['scheduled', 'confirmed'])
    .gte('scheduled_at', new Date(windowStart).toISOString())
    .lte('scheduled_at', new Date(windowEnd).toISOString())

  const clinicName = process.env.NEXT_PUBLIC_CLINIC_NAME || 'Dental Clinic'

  for (const apt of appointments || []) {
    const patient = apt.patients as { first_name: string; phone: string }
    if (!patient?.phone) continue

    const aptDate = new Date(apt.scheduled_at)
    const timeStr = format(aptDate, 'h:mm a')

    // Short reminder SMS (cheaper than WhatsApp for 2h)
    const { sendSMS } = await import('./sms')
    const result = await sendSMS(
      patient.phone,
      `Reminder: Your dental appointment is in 2 hours at ${timeStr}. Please arrive 5 mins early. - ${clinicName}`
    )

    result.success ? results.sent++ : results.failed++
  }

  return results
}

// ── Send outstanding balance reminders ────────────────────────
export async function sendBalanceReminders(): Promise<{ sent: number; failed: number }> {
  const supabase = getAdminClient()
  const results = { sent: 0, failed: 0 }

  // Invoices overdue by 7+ days
  const sevenDaysAgo = new Date()
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)

  const { data: invoices } = await supabase
    .from('invoices')
    .select(`
      id, invoice_number, balance_due, due_date,
      patients ( first_name, last_name, phone )
    `)
    .eq('status', 'overdue')
    .gt('balance_due', 0)
    .lt('due_date', sevenDaysAgo.toISOString())

  const clinicName = process.env.NEXT_PUBLIC_CLINIC_NAME || 'Dental Clinic'
  const clinicPhone = process.env.CLINIC_PHONE || '0700 000 000'

  for (const inv of invoices || []) {
    const patient = inv.patients as { first_name: string; last_name: string; phone: string }
    if (!patient?.phone) continue

    const result = await sendBalanceDueReminder({
      patient_name: `${patient.first_name} ${patient.last_name}`,
      patient_phone: patient.phone,
      invoice_number: inv.invoice_number,
      balance_due: inv.balance_due,
      due_date: inv.due_date ? format(new Date(inv.due_date), 'd MMM yyyy') : 'Overdue',
      clinic_name: clinicName,
      clinic_phone: clinicPhone,
    })

    result.success ? results.sent++ : results.failed++
  }

  return results
}
