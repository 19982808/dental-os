import crypto from 'crypto'
// ============================================================
// M-PESA DARAJA API - STK PUSH (Lipa Na M-Pesa Online)
// Docs: https://developer.safaricom.co.ke/Documentation
// ============================================================

const IS_SANDBOX = process.env.MPESA_ENVIRONMENT !== 'production'
const MPESA_BASE = IS_SANDBOX
  ? 'https://sandbox.safaricom.co.ke'
  : 'https://api.safaricom.co.ke'

// ── Get OAuth Token ────────────────────────────────────────────
async function getMpesaToken(): Promise<string> {
  const key = process.env.MPESA_CONSUMER_KEY!
  const secret = process.env.MPESA_CONSUMER_SECRET!
  const credentials = Buffer.from(`${key}:${secret}`).toString('base64')

  const response = await fetch(`${MPESA_BASE}/oauth/v1/generate?grant_type=client_credentials`, {
    method: 'GET',
    headers: { Authorization: `Basic ${credentials}` },
  })

  if (!response.ok) throw new Error('Failed to get M-Pesa OAuth token')
  const data = await response.json()
  return data.access_token
}

// ── Generate Password ──────────────────────────────────────────
function generatePassword(shortcode: string, passkey: string, timestamp: string): string {
  const str = shortcode + passkey + timestamp
  return Buffer.from(str).toString('base64')
}

// ── Get Timestamp ──────────────────────────────────────────────
function getTimestamp(): string {
  const now = new Date()
  return now.getFullYear().toString() +
    String(now.getMonth() + 1).padStart(2, '0') +
    String(now.getDate()).padStart(2, '0') +
    String(now.getHours()).padStart(2, '0') +
    String(now.getMinutes()).padStart(2, '0') +
    String(now.getSeconds()).padStart(2, '0')
}

// ── Format Phone ───────────────────────────────────────────────
function formatMpesaPhone(phone: string): string {
  let clean = phone.replace(/[\s\-\(\)\+]/g, '')
  if (clean.startsWith('0')) clean = '254' + clean.slice(1)
  if (clean.startsWith('+254')) clean = clean.slice(1)
  return clean
}

// ── Types ──────────────────────────────────────────────────────

export interface STKPushRequest {
  phone: string          // Patient phone number
  amount: number         // Amount in KES (whole number)
  invoice_number: string // Your invoice reference
  patient_name: string   // For description
  account_reference?: string
}

export interface STKPushResult {
  success: boolean
  checkout_request_id?: string
  merchant_request_id?: string
  response_description?: string
  error?: string
}

export interface MpesaCallbackResult {
  success: boolean
  checkout_request_id: string
  merchant_request_id: string
  amount?: number
  mpesa_receipt?: string
  phone?: string
  transaction_date?: string
  error_code?: string
  error_message?: string
}

// ── STK Push (prompt payment on customer's phone) ──────────────
export async function initiateStkPush(req: STKPushRequest): Promise<STKPushResult> {
  try {
    const token = await getMpesaToken()
    const shortcode = process.env.MPESA_SHORTCODE!
    const passkey = process.env.MPESA_PASSKEY!
    const timestamp = getTimestamp()
    const password = generatePassword(shortcode, passkey, timestamp)
    const phone = formatMpesaPhone(req.phone)

    const payload = {
      BusinessShortCode: shortcode,
      Password: password,
      Timestamp: timestamp,
      TransactionType: 'CustomerPayBillOnline',
      Amount: Math.ceil(req.amount), // M-Pesa requires whole numbers
      PartyA: phone,
      PartyB: shortcode,
      PhoneNumber: phone,
      CallBackURL: process.env.MPESA_CALLBACK_URL!,
      AccountReference: req.account_reference || req.invoice_number,
      TransactionDesc: `Payment for ${req.invoice_number} - ${req.patient_name}`.slice(0, 50),
    }

    const response = await fetch(`${MPESA_BASE}/mpesa/stkpush/v1/processrequest`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    })

    const data = await response.json()

    if (data.ResponseCode === '0') {
      return {
        success: true,
        checkout_request_id: data.CheckoutRequestID,
        merchant_request_id: data.MerchantRequestID,
        response_description: data.ResponseDescription,
      }
    }

    return { success: false, error: data.errorMessage || data.ResponseDescription || 'STK push failed' }
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'M-Pesa error' }
  }
}

// ── STK Push Query (check status) ─────────────────────────────
export async function queryStkPushStatus(checkoutRequestId: string): Promise<{
  success: boolean
  status?: string
  error?: string
}> {
  try {
    const token = await getMpesaToken()
    const shortcode = process.env.MPESA_SHORTCODE!
    const passkey = process.env.MPESA_PASSKEY!
    const timestamp = getTimestamp()
    const password = generatePassword(shortcode, passkey, timestamp)

    const response = await fetch(`${MPESA_BASE}/mpesa/stkpushquery/v1/query`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        BusinessShortCode: shortcode,
        Password: password,
        Timestamp: timestamp,
        CheckoutRequestID: checkoutRequestId,
      }),
    })

    const data = await response.json()
    return { success: data.ResultCode === '0', status: data.ResultDesc }
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Query failed' }
  }
}

// ── Parse M-Pesa Callback ──────────────────────────────────────
export function parseMpesaCallback(body: Record<string, unknown>): MpesaCallbackResult {
  try {
    const stk = (body.Body as Record<string, unknown>)?.stkCallback as Record<string, unknown>
    const resultCode = stk.ResultCode as number
    const success = resultCode === 0

    const base: MpesaCallbackResult = {
      success,
      checkout_request_id: stk.CheckoutRequestID as string,
      merchant_request_id: stk.MerchantRequestID as string,
    }

    if (success) {
      const items = (stk.CallbackMetadata as Record<string, unknown>)?.Item as Record<string, unknown>[]
      const get = (name: string) => items?.find(i => i.Name === name)?.Value

      base.amount = get('Amount') as number
      base.mpesa_receipt = get('MpesaReceiptNumber') as string
      base.phone = String(get('PhoneNumber') || '')
      base.transaction_date = String(get('TransactionDate') || '')
    } else {
      base.error_code = String(resultCode)
      base.error_message = stk.ResultDesc as string
    }

    return base
  } catch {
    return {
      success: false,
      checkout_request_id: '',
      merchant_request_id: '',
      error_message: 'Failed to parse callback',
    }
  }
  import crypto from 'crypto'

export function verifyMpesaSignature(body: string, signature: string) {
  const secret = process.env.MPESA_CONSUMER_SECRET || ''

  const hash = crypto
    .createHmac('sha256', secret)
    .update(body)
    .digest('hex')

  return hash === signature
}
}
