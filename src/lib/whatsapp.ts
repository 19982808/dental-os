// ============================================================
// WHATSAPP BUSINESS API SERVICE
// Uses Meta WhatsApp Cloud API (free tier: 1000 conversations/month)
// Docs: https://developers.facebook.com/docs/whatsapp/cloud-api
// ============================================================

const WA_API_BASE = 'https://graph.facebook.com/v19.0'
const PHONE_NUMBER_ID = process.env.WHATSAPP_PHONE_NUMBER_ID!
const TOKEN = process.env.WHATSAPP_API_TOKEN!

// ── Types ────────────────────────────────────────────────────

export interface WAMessageResult {
  success: boolean
  message_id?: string
  error?: string
}

export interface AppointmentReminderData {
  patient_name: string
  patient_phone: string
  appointment_date: string   // "Monday, 23 June 2026"
  appointment_time: string   // "10:30 AM"
  dentist_name: string
  procedure_type: string
  clinic_name: string
  clinic_phone: string
}

export interface PaymentReceiptData {
  patient_name: string
  patient_phone: string
  invoice_number: string
  amount_paid: number
  payment_method: string
  balance_due: number
  clinic_name: string
}

// ── Format Kenyan phone numbers ───────────────────────────────
function formatKEPhone(phone: string): string {
  // Remove spaces, dashes, brackets
  let clean = phone.replace(/[\s\-\(\)]/g, '')
  // 0712345678 → 254712345678
  if (clean.startsWith('0')) clean = '254' + clean.slice(1)
  // +254... → 254...
  if (clean.startsWith('+')) clean = clean.slice(1)
  // Already 254...
  return clean
}

// ── Core send function ────────────────────────────────────────
async function sendWhatsAppMessage(payload: Record<string, unknown>): Promise<WAMessageResult> {
  try {
    const response = await fetch(`${WA_API_BASE}/${PHONE_NUMBER_ID}/messages`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    })

    const data = await response.json()

    if (!response.ok) {
      console.error('WhatsApp API error:', data)
      return { success: false, error: data.error?.message || 'WhatsApp send failed' }
    }

    return { success: true, message_id: data.messages?.[0]?.id }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Network error'
    console.error('WhatsApp send error:', msg)
    return { success: false, error: msg }
  }
}

// ── Template Messages (must be pre-approved in Meta Business Manager) ──

/**
 * Send appointment reminder (24h before)
 * Template: appointment_reminder
 * Body: "Hello {{1}}, this is a reminder that you have a dental appointment tomorrow, {{2}} at {{3}} with {{4}} for {{5}}. Please reply CONFIRM or call us at {{6}} if you need to reschedule."
 */
export async function sendAppointmentReminder(data: AppointmentReminderData): Promise<WAMessageResult> {
  const phone = formatKEPhone(data.patient_phone)
  
  return sendWhatsAppMessage({
    messaging_product: 'whatsapp',
    to: phone,
    type: 'template',
    template: {
      name: process.env.WHATSAPP_TEMPLATE_APPOINTMENT_REMINDER || 'appointment_reminder',
      language: { code: 'en' },
      components: [
        {
          type: 'body',
          parameters: [
            { type: 'text', text: data.patient_name },
            { type: 'text', text: data.appointment_date },
            { type: 'text', text: data.appointment_time },
            { type: 'text', text: data.dentist_name },
            { type: 'text', text: data.procedure_type },
            { type: 'text', text: data.clinic_phone },
          ],
        },
      ],
    },
  })
}

/**
 * Send appointment confirmation
 * Template: appointment_confirmed
 * Body: "✅ Confirmed! Hello {{1}}, your appointment on {{2}} at {{3}} with {{4}} is confirmed. See you then! - {{5}}"
 */
export async function sendAppointmentConfirmation(data: AppointmentReminderData): Promise<WAMessageResult> {
  const phone = formatKEPhone(data.patient_phone)

  return sendWhatsAppMessage({
    messaging_product: 'whatsapp',
    to: phone,
    type: 'template',
    template: {
      name: process.env.WHATSAPP_TEMPLATE_APPOINTMENT_CONFIRMED || 'appointment_confirmed',
      language: { code: 'en' },
      components: [
        {
          type: 'body',
          parameters: [
            { type: 'text', text: data.patient_name },
            { type: 'text', text: data.appointment_date },
            { type: 'text', text: data.appointment_time },
            { type: 'text', text: data.dentist_name },
            { type: 'text', text: data.clinic_name },
          ],
        },
      ],
    },
  })
}

/**
 * Send appointment cancellation notice
 */
export async function sendAppointmentCancellation(data: {
  patient_name: string
  patient_phone: string
  appointment_date: string
  appointment_time: string
  reason?: string
  clinic_name: string
  clinic_phone: string
}): Promise<WAMessageResult> {
  const phone = formatKEPhone(data.patient_phone)

  return sendWhatsAppMessage({
    messaging_product: 'whatsapp',
    to: phone,
    type: 'template',
    template: {
      name: process.env.WHATSAPP_TEMPLATE_APPOINTMENT_CANCELLED || 'appointment_cancelled',
      language: { code: 'en' },
      components: [
        {
          type: 'body',
          parameters: [
            { type: 'text', text: data.patient_name },
            { type: 'text', text: data.appointment_date },
            { type: 'text', text: data.appointment_time },
            { type: 'text', text: data.reason || 'scheduling conflict' },
            { type: 'text', text: data.clinic_phone },
          ],
        },
      ],
    },
  })
}

/**
 * Send payment receipt via WhatsApp
 * Template: payment_receipt
 */
export async function sendPaymentReceipt(data: PaymentReceiptData): Promise<WAMessageResult> {
  const phone = formatKEPhone(data.patient_phone)

  return sendWhatsAppMessage({
    messaging_product: 'whatsapp',
    to: phone,
    type: 'template',
    template: {
      name: process.env.WHATSAPP_TEMPLATE_PAYMENT_RECEIPT || 'payment_receipt',
      language: { code: 'en' },
      components: [
        {
          type: 'body',
          parameters: [
            { type: 'text', text: data.patient_name },
            { type: 'text', text: data.invoice_number },
            { type: 'text', text: `KES ${data.amount_paid.toLocaleString()}` },
            { type: 'text', text: data.payment_method },
            { type: 'text', text: data.balance_due > 0 ? `KES ${data.balance_due.toLocaleString()} remaining` : 'Fully paid ✅' },
            { type: 'text', text: data.clinic_name },
          ],
        },
      ],
    },
  })
}

/**
 * Send balance due reminder
 */
export async function sendBalanceDueReminder(data: {
  patient_name: string
  patient_phone: string
  invoice_number: string
  balance_due: number
  due_date: string
  clinic_name: string
  clinic_phone: string
}): Promise<WAMessageResult> {
  const phone = formatKEPhone(data.patient_phone)

  return sendWhatsAppMessage({
    messaging_product: 'whatsapp',
    to: phone,
    type: 'template',
    template: {
      name: process.env.WHATSAPP_TEMPLATE_BALANCE_DUE || 'balance_due',
      language: { code: 'en' },
      components: [
        {
          type: 'body',
          parameters: [
            { type: 'text', text: data.patient_name },
            { type: 'text', text: data.invoice_number },
            { type: 'text', text: `KES ${data.balance_due.toLocaleString()}` },
            { type: 'text', text: data.due_date },
            { type: 'text', text: data.clinic_phone },
          ],
        },
      ],
    },
  })
}

/**
 * Send a free-form text message (only within 24h customer service window)
 * Use for: replies to patient messages, follow-ups after patient contacts you
 */
export async function sendFreeTextMessage(phone: string, message: string): Promise<WAMessageResult> {
  return sendWhatsAppMessage({
    messaging_product: 'whatsapp',
    to: formatKEPhone(phone),
    type: 'text',
    text: { body: message },
  })
}

/**
 * Send post-treatment care instructions (interactive with buttons)
 */
export async function sendPostTreatmentInstructions(data: {
  patient_name: string
  patient_phone: string
  procedure: string
  instructions: string
  clinic_phone: string
}): Promise<WAMessageResult> {
  const phone = formatKEPhone(data.patient_phone)

  // Use interactive message with quick reply buttons
  return sendWhatsAppMessage({
    messaging_product: 'whatsapp',
    to: phone,
    type: 'interactive',
    interactive: {
      type: 'button',
      body: {
        text: `Hello ${data.patient_name}! 🦷\n\nThank you for visiting us today for your *${data.procedure}*.\n\n*Post-treatment care:*\n${data.instructions}\n\nIf you experience any unusual pain or swelling, please contact us immediately.`,
      },
      action: {
        buttons: [
          { type: 'reply', reply: { id: 'understood', title: '✅ Got it, thanks!' } },
          { type: 'reply', reply: { id: 'call_us', title: '📞 Call the clinic' } },
          { type: 'reply', reply: { id: 'book_followup', title: '📅 Book follow-up' } },
        ],
      },
    },
  })
}

// ── Webhook handler ────────────────────────────────────────────
export function verifyWebhookChallenge(mode: string, token: string, challenge: string): string | null {
  if (mode === 'subscribe' && token === process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN) {
    return challenge
  }
  return null
}

export interface IncomingWhatsAppMessage {
  from: string
  message_id: string
  type: string
  text?: string
  button_reply?: { id: string; title: string }
  timestamp: number
}

export function parseWebhookPayload(body: Record<string, unknown>): IncomingWhatsAppMessage[] {
  const messages: IncomingWhatsAppMessage[] = []
  
  try {
    const entry = (body.entry as Record<string, unknown>[])?.[0]
    const changes = (entry?.changes as Record<string, unknown>[])?.[0]
    const value = changes?.value as Record<string, unknown>
    const msgs = value?.messages as Record<string, unknown>[]

    if (!msgs) return messages

    for (const msg of msgs) {
      const parsed: IncomingWhatsAppMessage = {
        from: msg.from as string,
        message_id: msg.id as string,
        type: msg.type as string,
        timestamp: msg.timestamp as number,
      }

      if (msg.type === 'text') {
        parsed.text = (msg.text as Record<string, string>)?.body
      } else if (msg.type === 'interactive') {
        const interactive = msg.interactive as Record<string, unknown>
        if ((interactive.type as string) === 'button_reply') {
          parsed.button_reply = interactive.button_reply as { id: string; title: string }
        }
      }

      messages.push(parsed)
    }
  } catch (e) {
    console.error('Error parsing WhatsApp webhook:', e)
  }

  return messages
}
