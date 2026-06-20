// ============================================================
// APPOINTMENT SETTINGS API
// POST /api/appointments/book    — Book new appointment
// GET  /api/appointments/slots   — Available time slots
// POST /api/appointments/confirm — Confirm + send WhatsApp
// POST /api/appointments/cancel  — Cancel + notify patient
// ============================================================
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase'
import { sendAppointmentConfirmation, sendAppointmentCancellation } from '@/lib/whatsapp'
import { smsAppointmentConfirmed } from '@/lib/sms'
import { format } from 'date-fns'

// ── GET available time slots ──────────────────────────────────
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const date = searchParams.get('date')        // YYYY-MM-DD
  const dentistId = searchParams.get('dentist_id')
  const duration = parseInt(searchParams.get('duration') || '30')

  if (!date || !dentistId) {
    return NextResponse.json({ error: 'date and dentist_id required' }, { status: 400 })
  }

  const supabase = createAdminClient()

  // Get clinic settings
  const { data: settings } = await supabase
    .from('clinic_settings')
    .select('working_hours, appointment_duration_mins')
    .single()

  const workingHours = settings?.working_hours || {
    mon: { open: '08:00', close: '18:00' },
    tue: { open: '08:00', close: '18:00' },
    wed: { open: '08:00', close: '18:00' },
    thu: { open: '08:00', close: '18:00' },
    fri: { open: '08:00', close: '18:00' },
    sat: { open: '08:00', close: '14:00' },
    sun: null,
  }

  const dayNames = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']
  const dayOfWeek = new Date(date).getDay()
  const dayKey = dayNames[dayOfWeek]
  const hours = workingHours[dayKey]

  if (!hours) {
    return NextResponse.json({ slots: [], message: 'Clinic closed on this day' })
  }

  // Generate all possible slots
  const [openH, openM] = hours.open.split(':').map(Number)
  const [closeH, closeM] = hours.close.split(':').map(Number)
  const openMinutes = openH * 60 + openM
  const closeMinutes = closeH * 60 + closeM
  const slotDuration = duration || settings?.appointment_duration_mins || 30

  const allSlots: string[] = []
  for (let m = openMinutes; m + slotDuration <= closeMinutes; m += slotDuration) {
    const h = Math.floor(m / 60)
    const min = m % 60
    allSlots.push(`${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`)
  }

  // Get existing appointments for this dentist on this date
  const { data: booked } = await supabase
    .from('appointments')
    .select('scheduled_at, duration_mins')
    .eq('dentist_id', dentistId)
    .gte('scheduled_at', `${date}T00:00:00`)
    .lte('scheduled_at', `${date}T23:59:59`)
    .not('status', 'in', '(cancelled,no_show)')

  // Mark booked slots as unavailable
  const bookedSlots = new Set<string>()
  for (const apt of booked || []) {
    const aptTime = new Date(apt.scheduled_at)
    const aptMinutes = aptTime.getHours() * 60 + aptTime.getMinutes()
    const aptDuration = apt.duration_mins || slotDuration

    // Block all slots this appointment occupies
    for (let m = aptMinutes; m < aptMinutes + aptDuration; m += slotDuration) {
      const h = Math.floor(m / 60)
      const min = m % 60
      bookedSlots.add(`${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`)
    }
  }

  const slots = allSlots.map(slot => ({
    time: slot,
    available: !bookedSlots.has(slot),
    datetime: `${date}T${slot}:00`,
  }))

  return NextResponse.json({ slots, date, dentist_id: dentistId })
}

// ── POST — Book / Confirm / Cancel ───────────────────────────
export async function POST(request: NextRequest) {
  const { pathname } = new URL(request.url)
  const body = await request.json()

  if (pathname.endsWith('/confirm')) return confirmAppointment(body)
  if (pathname.endsWith('/cancel')) return cancelAppointment(body)
  return bookAppointment(body)
}

async function bookAppointment(body: Record<string, unknown>) {
  const supabase = createAdminClient()

  const {
    patient_id, dentist_id, scheduled_at, duration_mins,
    type, chief_complaint, send_confirmation,
  } = body

  // Check for conflicts
  const aptDate = new Date(scheduled_at as string)
  const endTime = new Date(aptDate.getTime() + (duration_mins as number || 30) * 60000)

  const { data: conflicts } = await supabase
    .from('appointments')
    .select('id')
    .eq('dentist_id', dentist_id)
    .not('status', 'in', '(cancelled,no_show)')
    .gte('scheduled_at', aptDate.toISOString())
    .lt('scheduled_at', endTime.toISOString())

  if (conflicts && conflicts.length > 0) {
    return NextResponse.json({ error: 'Time slot is already booked' }, { status: 409 })
  }

  const { data: appointment, error } = await supabase
    .from('appointments')
    .insert({ patient_id, dentist_id, scheduled_at, duration_mins, type, chief_complaint })
    .select(`*, patients(first_name, last_name, phone), employees(first_name, last_name)`)
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // Send WhatsApp confirmation if requested
  if (send_confirmation && appointment) {
    const patient = appointment.patients as Record<string, string>
    const dentist = appointment.employees as Record<string, string>

    if (patient?.phone) {
      const clinicName = process.env.NEXT_PUBLIC_CLINIC_NAME || 'Dental Clinic'
      const clinicPhone = process.env.CLINIC_PHONE || '0700 000 000'
      const aptDate = new Date(scheduled_at as string)

      const waResult = await sendAppointmentConfirmation({
        patient_name: patient.first_name,
        patient_phone: patient.phone,
        appointment_date: format(aptDate, 'EEEE, d MMMM yyyy'),
        appointment_time: format(aptDate, 'h:mm a'),
        dentist_name: `Dr. ${dentist?.last_name || 'Your Dentist'}`,
        procedure_type: type as string || 'Dental Appointment',
        clinic_name: clinicName,
        clinic_phone: clinicPhone,
      })

      if (!waResult.success) {
        await smsAppointmentConfirmed({
          patient_name: patient.first_name,
          patient_phone: patient.phone,
          date: format(aptDate, 'EEEE, d MMMM yyyy'),
          time: format(aptDate, 'h:mm a'),
          clinic_name: clinicName,
        })
      }
    }
  }

  return NextResponse.json({ success: true, appointment })
}

async function confirmAppointment(body: Record<string, unknown>) {
  const supabase = createAdminClient()
  const { appointment_id } = body

  const { data: apt } = await supabase
    .from('appointments')
    .update({ status: 'confirmed', confirmed_at: new Date().toISOString() })
    .eq('id', appointment_id)
    .select(`*, patients(first_name, last_name, phone), employees(first_name, last_name)`)
    .single()

  if (apt) {
    const patient = apt.patients as Record<string, string>
    const dentist = apt.employees as Record<string, string>
    if (patient?.phone) {
      const aptDate = new Date(apt.scheduled_at)
      await sendAppointmentConfirmation({
        patient_name: patient.first_name,
        patient_phone: patient.phone,
        appointment_date: format(aptDate, 'EEEE, d MMMM yyyy'),
        appointment_time: format(aptDate, 'h:mm a'),
        dentist_name: `Dr. ${dentist?.last_name}`,
        procedure_type: apt.type,
        clinic_name: process.env.NEXT_PUBLIC_CLINIC_NAME || 'Dental Clinic',
        clinic_phone: process.env.CLINIC_PHONE || '0700 000 000',
      })
    }
  }

  return NextResponse.json({ success: true })
}

async function cancelAppointment(body: Record<string, unknown>) {
  const supabase = createAdminClient()
  const { appointment_id, reason } = body

  const { data: apt } = await supabase
    .from('appointments')
    .update({ status: 'cancelled', cancellation_reason: reason })
    .eq('id', appointment_id)
    .select(`*, patients(first_name, last_name, phone)`)
    .single()

  if (apt) {
    const patient = apt.patients as Record<string, string>
    if (patient?.phone) {
      const aptDate = new Date(apt.scheduled_at)
      await sendAppointmentCancellation({
        patient_name: patient.first_name,
        patient_phone: patient.phone,
        appointment_date: format(aptDate, 'EEEE, d MMMM yyyy'),
        appointment_time: format(aptDate, 'h:mm a'),
        reason: reason as string,
        clinic_name: process.env.NEXT_PUBLIC_CLINIC_NAME || 'Dental Clinic',
        clinic_phone: process.env.CLINIC_PHONE || '0700 000 000',
      })
    }
  }

  return NextResponse.json({ success: true })
}
