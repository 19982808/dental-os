// ============================================================
// WHATSAPP WEBHOOK API ROUTE
// GET  → Meta webhook verification
// POST → Incoming messages from patients
// ============================================================
import { NextRequest, NextResponse } from 'next/server'
import { verifyWebhookChallenge, parseWebhookPayload, sendFreeTextMessage } from '@/lib/whatsapp'
import { createAdminClient } from '@/lib/supabase'

// Meta sends a GET to verify your webhook endpoint
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const mode = searchParams.get('hub.mode') || ''
  const token = searchParams.get('hub.verify_token') || ''
  const challenge = searchParams.get('hub.challenge') || ''

  const result = verifyWebhookChallenge(mode, token, challenge)

  if (result) {
    return new NextResponse(result, { status: 200 })
  }
  return new NextResponse('Forbidden', { status: 403 })
}

// Meta sends POST for incoming messages
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const messages = parseWebhookPayload(body)
    const supabase = createAdminClient()
    const clinicName = process.env.NEXT_PUBLIC_CLINIC_NAME || 'Dental Clinic'

    for (const msg of messages) {
      // Log incoming message
      await supabase.from('whatsapp_messages').insert({
        direction: 'inbound',
        from_phone: msg.from,
        message_id: msg.message_id,
        type: msg.type,
        content: msg.text || JSON.stringify(msg.button_reply),
        received_at: new Date(msg.timestamp * 1000).toISOString(),
      }).catch(() => {}) // non-critical

      // Handle button replies
      if (msg.button_reply) {
        const { id } = msg.button_reply

        if (id === 'understood') {
          await sendFreeTextMessage(
            msg.from,
            `Great! Take care and feel free to reach us anytime. 🦷 - ${clinicName}`
          )
        } else if (id === 'call_us') {
          await sendFreeTextMessage(
            msg.from,
            `Please call us at ${process.env.CLINIC_PHONE || '0700 000 000'} and we'll assist you right away. - ${clinicName}`
          )
        } else if (id === 'book_followup') {
          await sendFreeTextMessage(
            msg.from,
            `To book a follow-up appointment, please call us at ${process.env.CLINIC_PHONE || '0700 000 000'} or visit our clinic. - ${clinicName}`
          )
        }
      }

      // Handle text messages — auto-reply with info
      if (msg.type === 'text' && msg.text) {
        const lower = msg.text.toLowerCase()

        if (lower.includes('appointment') || lower.includes('book') || lower.includes('appt')) {
          await sendFreeTextMessage(
            msg.from,
            `Hi! 👋 To book or manage your appointment, please call us at ${process.env.CLINIC_PHONE || '0700 000 000'} or visit ${clinicName}. Our team is available Mon-Sat 8am-6pm.`
          )
        } else if (lower.includes('result') || lower.includes('xray') || lower.includes('report')) {
          await sendFreeTextMessage(
            msg.from,
            `Your dental records and x-ray results are available at the clinic. Please call us at ${process.env.CLINIC_PHONE} or visit us during working hours.`
          )
        } else if (lower.includes('payment') || lower.includes('bill') || lower.includes('invoice') || lower.includes('mpesa')) {
          await sendFreeTextMessage(
            msg.from,
            `For billing queries, please call us at ${process.env.CLINIC_PHONE || '0700 000 000'}. You can also pay via M-Pesa to our Paybill: ${process.env.MPESA_SHORTCODE || 'contact us'}.`
          )
        } else if (lower === 'confirm') {
          // Patient confirming appointment
          await sendFreeTextMessage(
            msg.from,
            `✅ Thank you for confirming! We'll see you at your scheduled appointment. If anything changes, please let us know. - ${clinicName}`
          )
          // TODO: Update appointment status in DB based on phone number lookup
        } else if (lower === 'cancel') {
          await sendFreeTextMessage(
            msg.from,
            `We're sorry to hear that. To cancel or reschedule your appointment, please call us at ${process.env.CLINIC_PHONE || '0700 000 000'}. - ${clinicName}`
          )
        } else {
          // Generic auto-reply
          await sendFreeTextMessage(
            msg.from,
            `Hello! 🦷 Thank you for contacting ${clinicName}.\n\nReply with:\n• *APPOINTMENT* - Book or check appointments\n• *CONFIRM* - Confirm your appointment\n• *CANCEL* - Cancel your appointment\n• *PAYMENT* - Payment queries\n\nOr call us at ${process.env.CLINIC_PHONE || '0700 000 000'}`
          )
        }
      }
    }

    // Always return 200 to Meta to acknowledge receipt
    return NextResponse.json({ status: 'ok' }, { status: 200 })
  } catch (err) {
    console.error('WhatsApp webhook error:', err)
    return NextResponse.json({ status: 'error' }, { status: 200 }) // still 200 to avoid Meta retries
  }
}
