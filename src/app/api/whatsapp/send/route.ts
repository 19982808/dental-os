// ============================================================
// WHATSAPP SEND API — Dashboard-triggered messages
// POST /api/whatsapp/send
// ============================================================
import { NextRequest, NextResponse } from 'next/server'
import {
  sendAppointmentReminder,
  sendAppointmentConfirmation,
  sendAppointmentCancellation,
  sendPaymentReceipt,
  sendBalanceDueReminder,
  sendPostTreatmentInstructions,
  sendFreeTextMessage,
} from '@/lib/whatsapp'
import { createAdminClient } from '@/lib/supabase'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { type, data } = body

    if (!type || !data) {
      return NextResponse.json({ error: 'Missing type or data' }, { status: 400 })
    }

    const supabase = createAdminClient()
    let result

    switch (type) {
      case 'appointment_reminder':
        result = await sendAppointmentReminder(data)
        break
      case 'appointment_confirmed':
        result = await sendAppointmentConfirmation(data)
        break
      case 'appointment_cancelled':
        result = await sendAppointmentCancellation(data)
        break
      case 'payment_receipt':
        result = await sendPaymentReceipt(data)
        break
      case 'balance_due':
        result = await sendBalanceDueReminder(data)
        break
      case 'post_treatment':
        result = await sendPostTreatmentInstructions(data)
        break
      case 'custom':
        result = await sendFreeTextMessage(data.phone, data.message)
        break
      default:
        return NextResponse.json({ error: `Unknown type: ${type}` }, { status: 400 })
    }

    // Log the notification
    if (result.success) {
      await supabase.from('notification_log').insert({
        channel: 'whatsapp',
        type,
        status: 'sent',
        message_id: result.message_id,
        recipient_phone: data.patient_phone || data.phone,
        metadata: data,
      }).catch(() => {})
    }

    return NextResponse.json(result)
  } catch (err) {
    console.error('WhatsApp send error:', err)
    return NextResponse.json({ success: false, error: 'Internal error' }, { status: 500 })
  }
}
