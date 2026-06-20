import crypto from 'crypto'

// ============================================================
// M-PESA DARAJA API - STK PUSH
// ============================================================

const IS_SANDBOX = process.env.MPESA_ENVIRONMENT !== 'production'
const MPESA_BASE = IS_SANDBOX
  ? 'https://sandbox.safaricom.co.ke'
  : 'https://api.safaricom.co.ke'

// ================= OAUTH TOKEN =================
async function getMpesaToken(): Promise<string> {
  const key = process.env.MPESA_CONSUMER_KEY!
  const secret = process.env.MPESA_CONSUMER_SECRET!
  const credentials = Buffer.from(`${key}:${secret}`).toString('base64')

  const response = await fetch(
    `${MPESA_BASE}/oauth/v1/generate?grant_type=client_credentials`,
    {
      method: 'GET',
      headers: { Authorization: `Basic ${credentials}` },
    }
  )

  if (!response.ok) throw new Error('Failed to get M-Pesa token')

  const data = await response.json()
  return data.access_token
}

// ================= HELPERS =================
function generatePassword(
  shortcode: string,
  passkey: string,
  timestamp: string
): string {
  return Buffer.from(shortcode + passkey + timestamp).toString('base64')
}

function getTimestamp(): string {
  const now = new Date()
  return (
    now.getFullYear().toString() +
    String(now.getMonth() + 1).padStart(2, '0') +
    String(now.getDate()).padStart(2, '0') +
    String(now.getHours()).padStart(2, '0') +
    String(now.getMinutes()).padStart(2, '0') +
    String(now.getSeconds()).padStart(2, '0')
  )
}

function formatMpesaPhone(phone: string): string {
  let clean = phone.replace(/[\s\-\(\)\+]/g, '')

  if (clean.startsWith('0')) clean = '254' + clean.slice(1)
  if (clean.startsWith('254')) return clean
  if (clean.startsWith('254')) return clean
  if (clean.startsWith('254')) return clean

  return clean
}

// ================= TYPES =================
export interface STKPushRequest {
  phone: string
  amount: number
  invoice_number: string
  patient_name: string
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

// ================= STK PUSH =================
export async function initiateStkPush(
  req: STKPushRequest
): Promise<STKPushResult> {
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
      Amount: Math.ceil(req.amount),
      PartyA: phone,
      PartyB: shortcode,
      PhoneNumber: phone,
      CallBackURL: process.env.MPESA_CALLBACK_URL!,
      AccountReference: req.account_reference || req.invoice_number,
      TransactionDesc: `Payment ${req.invoice_number} - ${req.patient_name}`.slice(
        0,
        50
      ),
    }

    const response = await fetch(
      `${MPESA_BASE}/mpesa/stkpush/v1/processrequest`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      }
    )

    const data = await response.json()

    if (data.ResponseCode === '0') {
      return {
        success: true,
        checkout_request_id: data.CheckoutRequestID,
        merchant_request_id: data.MerchantRequestID,
        response_description: data.ResponseDescription,
      }
    }

    return {
      success: false,
      error:
        data.errorMessage ||
        data.ResponseDescription ||
        'STK push failed',
    }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'M-Pesa error',
    }
  }
}

// ================= CALLBACK PARSER =================
export function parseMpesaCallback(
  body: Record<string, unknown>
): MpesaCallbackResult {
  try {
    const stk = (body.Body as any)?.stkCallback
    const resultCode = stk.ResultCode as number
    const success = resultCode === 0

    const base: MpesaCallbackResult = {
      success,
      checkout_request_id: stk.CheckoutRequestID,
      merchant_request_id: stk.MerchantRequestID,
    }

    if (success) {
      const items = stk.CallbackMetadata?.Item || []

      const get = (name: string) =>
        items.find((i: any) => i.Name === name)?.Value

      base.amount = get('Amount')
      base.mpesa_receipt = get('MpesaReceiptNumber')
      base.phone = String(get('PhoneNumber') || '')
      base.transaction_date = String(get('TransactionDate') || '')
    } else {
      base.error_code = String(resultCode)
      base.error_message = stk.ResultDesc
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
}

// ================= STATUS QUERY =================
export async function queryStkPushStatus(
  checkoutRequestId: string
) {
  try {
    const token = await getMpesaToken()

    const shortcode = process.env.MPESA_SHORTCODE!
    const passkey = process.env.MPESA_PASSKEY!
    const timestamp = getTimestamp()
    const password = generatePassword(shortcode, passkey, timestamp)

    const response = await fetch(
      `${MPESA_BASE}/mpesa/stkpushquery/v1/query`,
      {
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
      }
    )

    const data = await response.json()

    return {
      success: data.ResultCode === '0',
      status: data.ResultDesc,
    }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Query failed',
    }
  }
}

// ================= SECURITY =================
export function verifyMpesaSignature(
  body: string,
  signature: string
): boolean {
  const secret = process.env.MPESA_CONSUMER_SECRET || ''

  const hash = crypto
    .createHmac('sha256', secret)
    .update(body)
    .digest('hex')

  return hash === signature
}
