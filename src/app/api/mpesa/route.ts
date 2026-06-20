import { NextRequest, NextResponse } from 'next/server'
import {
  initiateStkPush,
  parseMpesaCallback,
  queryStkPushStatus,
} from '@/lib/mpesa'
import { sendPaymentReceipt } from '@/lib/whatsapp'
import { smsPaymentReceived } from '@/lib/sms'
import { createAdminClient } from '@/lib/supabase'

// ================= TYPES =================
type PaymentRow = {
  amount: number
}

type MpesaTransaction = {
  invoice_id: string
  checkout_request_id: string
  merchant_request_id: string
  amount: number
  phone: string
}

type MpesaCallbackInvoice = {
  id: string
  invoice_number: string
  patient_id: string
  total_amount: number
  patients: {
    first_name: string
    last_name: string
    phone: string
  }
}

type MpesaCallbackTxn = {
  invoice_id: string
  invoices: MpesaCallbackInvoice
}

// ================= ROUTER =================
export async function POST(request: NextRequest) {
  const { pathname } = new URL(request.url)

  if (pathname.endsWith('/callback')) {
    return handleCallback(request)
  }

  return handleStkPush(request)
}

// ================= STK PUSH =================
async function handleStkPush(request: NextRequest) {
  try {
    const body = await request.json()
    const { invoice_id, phone, amount, invoice_number, patient_name } = body

    if (!invoice_id || !phone || !amount) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }

    const result = await initiateStkPush({
      phone,
      amount: Number(amount),
      invoice_number: invoice_number || invoice_id,
      patient_name: patient_name || 'Patient',
      account_reference: invoice_number || invoice_id,
    })

    // Save pending transaction
    if (result.success) {
      if (!result.checkout_request_id || !result.merchant_request_id) {
        throw new Error('Invalid STK response')
      }

      const supabase = createAdminClient()

      const txn: MpesaTransaction = {
        invoice_id,
        checkout_request_id: result.checkout_request_id,
        merchant_request_id: result.merchant_request_id,
        amount: Number(amount),
        phone,
      }

      await supabase
        .from('mpesa_transactions')
        .insert({
          ...txn,
          status: 'pending',
        })
        .catch(console.error)
    }

    return NextResponse.json(result)
  } catch (err) {
    console.error('STK Push Error:', err)

    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// ================= CALLBACK =================
async function handleCallback(request: NextRequest) {
  try {
    const body = await request.json()
    const result = parseMpesaCallback(body)

    const supabase = createAdminClient()

    if (!result.checkout_request_id || !result.mpesa_receipt) {
      return NextResponse.json({ ResultCode: 0, ResultDesc: 'Accepted' })
    }

    // ================= IDENTITY GUARD (NO DUPLICATES) =================
    const { data: existing } = await supabase
      .from('payments')
      .select('id')
      .eq('reference_number', result.mpesa_receipt)
      .maybeSingle()

    if (existing) {
      return NextResponse.json({
        ResultCode: 0,
        ResultDesc: 'Already processed',
      })
    }

    // ================= LOAD TRANSACTION =================
    const { data: txnRaw } = await supabase
      .from('mpesa_transactions')
      .select(`
        invoice_id,
        invoices (
          id,
          invoice_number,
          patient_id,
          total_amount,
          patients (
            first_name,
            last_name,
            phone
          )
        )
      `)
      .eq('checkout_request_id', result.checkout_request_id)
      .single()

    const txn = txnRaw as MpesaCallbackTxn | null

    if (!txn) {
      return NextResponse.json({ ResultCode: 0, ResultDesc: 'Accepted' })
    }

    const invoice = txn.invoices
    const patient = invoice.patients

    // ================= INSERT PAYMENT =================
    await supabase
      .from('payments')
      .insert({
        invoice_id: txn.invoice_id,
        patient_id: invoice.patient_id,
        amount: result.amount || 0,
        payment_method: 'mpesa',
        reference_number: result.mpesa_receipt,
        payment_date: new Date().toISOString(),
        notes: `M-Pesa ${result.mpesa_receipt}`,
      })
      .catch(console.error)

    // ================= RECALCULATE TOTALS =================
    const { data: payments } = await supabase
      .from('payments')
      .select('amount')
      .eq('invoice_id', txn.invoice_id)

    const totalPaid = (payments ?? []).reduce(
      (sum: number, p: PaymentRow) => sum + p.amount,
      0
    )

    const balanceDue = Math.max(0, invoice.total_amount - totalPaid)

    const status =
      balanceDue <= 0 ? 'paid' : totalPaid > 0 ? 'partial' : 'unpaid'

    await supabase
      .from('invoices')
      .update({
        amount_paid: totalPaid,
        balance_due: balanceDue,
        status,
      })
      .eq('id', txn.invoice_id)

    // ================= NOTIFICATIONS (NON-BLOCKING) =================
    const clinicName =
      process.env.NEXT_PUBLIC_CLINIC_NAME || 'Dental Clinic'

    sendPaymentReceipt({
      patient_name: `${patient.first_name} ${patient.last_name}`,
      patient_phone: patient.phone,
      invoice_number: invoice.invoice_number,
      amount_paid: result.amount || 0,
      payment_method: `M-Pesa (${result.mpesa_receipt})`,
      balance_due: balanceDue,
      clinic_name: clinicName,
    }).catch(console.error)

    smsPaymentReceived({
      patient_name: patient.first_name,
      patient_phone: patient.phone,
      amount: result.amount || 0,
      invoice: invoice.invoice_number,
      balance: balanceDue,
      clinic_name: clinicName,
    }).catch(console.error)

    // ================= ALWAYS ACK SAFARICOM =================
    return NextResponse.json({
      ResultCode: 0,
      ResultDesc: 'Accepted',
    })
  } catch (err) {
    console.error('Callback Error:', err)

    return NextResponse.json({
      ResultCode: 0,
      ResultDesc: 'Accepted',
    })
  }
}

// ================= QUERY STATUS =================
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const checkoutRequestId = searchParams.get('checkout_request_id')

  if (!checkoutRequestId) {
    return NextResponse.json(
      { error: 'Missing checkout_request_id' },
      { status: 400 }
    )
  }

  const result = await queryStkPushStatus(checkoutRequestId)
  return NextResponse.json(result)
}
