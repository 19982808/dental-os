// ============================================================
// AFRICA'S TALKING SMS SERVICE
// Backup/bulk SMS for Kenya + East Africa
// Docs: https://developers.africastalking.com/docs/sms
// ============================================================

const AT_BASE = 'https://api.africastalking.com/version1'
const AT_SANDBOX = 'https://api.sandbox.africastalking.com/version1'

function getBase() {
  return process.env.AT_USERNAME === 'sandbox' ? AT_SANDBOX : AT_BASE
}

function formatKEPhone(phone: string): string {
  let clean = phone.replace(/[\s\-\(\)]/g, '')
  if (clean.startsWith('0')) clean = '+254' + clean.slice(1)
  if (clean.startsWith('254') && !clean.startsWith('+')) clean = '+' + clean
  return clean
}

export interface SMSResult {
  success: boolean
  message_id?: string
  cost?: string
  error?: string
}

async function sendSMS(to: string | string[], message: string): Promise<SMSResult> {
  const recipients = Array.isArray(to) ? to.map(formatKEPhone) : [formatKEPhone(to)]

  try {
    const body = new URLSearchParams({
      username: process.env.AT_USERNAME!,
      to: recipients.join(','),
      message,
      from: process.env.AT_SENDER_ID || 'DENTAL',
    })

    const response = await fetch(`${getBase()}/messaging`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
        apiKey: process.env.AT_API_KEY!,
      },
      body: body.toString(),
    })

    const data = await response.json()
    const recipient = data.SMSMessageData?.Recipients?.[0]

    if (recipient?.status === 'Success') {
      return { success: true, message_id: recipient.messageId, cost: recipient.cost }
    }
    return { success: false, error: recipient?.status || 'SMS failed' }
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Network error' }
  }
}

// ── SMS Templates ─────────────────────────────────────────────

export async function smsAppointmentReminder(data: {
  patient_name: string
  patient_phone: string
  date: string
  time: string
  dentist: string
  clinic_name: string
  clinic_phone: string
}): Promise<SMSResult> {
  const msg = `Hi ${data.patient_name}, reminder: dental appt tomorrow ${data.date} at ${data.time} with ${data.dentist}. Call ${data.clinic_phone} to reschedule. - ${data.clinic_name}`
  return sendSMS(data.patient_phone, msg)
}

export async function smsAppointmentConfirmed(data: {
  patient_name: string
  patient_phone: string
  date: string
  time: string
  clinic_name: string
}): Promise<SMSResult> {
  const msg = `Hi ${data.patient_name}, your dental appointment on ${data.date} at ${data.time} is confirmed. See you then! - ${data.clinic_name}`
  return sendSMS(data.patient_phone, msg)
}

export async function smsPaymentReceived(data: {
  patient_name: string
  patient_phone: string
  amount: number
  invoice: string
  balance: number
  clinic_name: string
}): Promise<SMSResult> {
  const balanceNote = data.balance > 0 ? ` Balance: KES ${data.balance.toLocaleString()}.` : ' Fully paid.'
  const msg = `Hi ${data.patient_name}, payment of KES ${data.amount.toLocaleString()} received for ${data.invoice}.${balanceNote} Thank you! - ${data.clinic_name}`
  return sendSMS(data.patient_phone, msg)
}

export async function smsBulk(phones: string[], message: string): Promise<SMSResult> {
  return sendSMS(phones, message)
}

export { sendSMS }
