// ============================================================
// M-PESA API ROUTES
// POST /api/mpesa/stkpush   — Initiate payment
// POST /api/mpesa/callback  — Safaricom callback (auto-updates invoice)
// GET  /api/mpesa/query     — Check payment status
// ============================================================
import { NextRequest, NextResponse } from 'next/server'
import { initiateStkPush, parseMpesaCallback, queryStkPushStatus } from '@/lib/mpesa'
import { sendPaymentReceipt } from '@/lib/whatsapp'
import { smsPaymentReceived } from '@/lib/sms'
import { createAdminClient } from '@/lib/supabase'

// ── STK Push ─────────────────────────────────────────────────
export async function POST(request: NextRequest) {
  const { pathname } = new URL(request.url)

  // Route by path
  if (pathname.endsWith('/callback')) {
    return handleCallback(request)
  }
  return handleStkPush(request)
}

async function handleStkPush(request: NextRequest) {
  try {
    const body = await request.json()
    const { invoice_id, phone, amount, invoice_number, patient_name } = body

    if (!phone || !amount || !invoice_id) {
      return NextResponse.json({ error: 'Missing required fields: phone, amount, invoice_id' }, { status: 400 })
    }

    const result = await initiateStkPush({
      phone,
      amount: Number(amount),
      invoice_number: invoice_number || invoice_id,
      patient_name: patient_name || 'Patient',
      account_reference: invoice_number,
    })

    if (result.success) {
      // Store pending payment in DB
      const supabase = createAdminClient()
      await supabase.from('mpesa_transactions').insert({
        invoice_id,
        checkout_request_id: result.checkout_request_id,
        merchant_request_id: result.merchant_request_id,
        amount,
        phone,
        status: 'pending',
      }).catch(() => {})
    }

    return NextResponse.json(result)
  } catch (err) {
    console.error('STK push error:', err)
    return NextResponse.json({ success: false, error: 'Internal error' }, { status: 500 })
  }
}

async function handleCallback(request: NextRequest) {
  try {
    const body = await request.json()
    const result = parseMpesaCallback(body)
    const supabase = createAdminClient()

    // Update transaction record
    await supabase.from('mpesa_transactions').update({
      status: result.success ? 'completed' : 'failed',
      mpesa_receipt: result.mpesa_receipt,
      completed_at: new Date().toISOString(),
      raw_callback: body,
    }).eq('checkout_request_id', result.checkout_request_id).catch(() => {})

    if (result.success && result.amount) {
      // Find the invoice for this transaction
      const { data: txn } = await supabase
        .from('mpesa_transactions')
        .select('invoice_id, invoices(invoice_number, patient_id, total_amount, patients(first_name, last_name, phone))')
        .eq('checkout_request_id', result.checkout_request_id)
        .single()

      if (txn) {
        const invoice = txn.invoices as Record<string, unknown>
        const patient = (invoice?.patients || {}) as Record<string, string>

        // Record payment
        await supabase.from('payments').insert({
          invoice_id: txn.invoice_id,
          patient_id: invoice?.patient_id,
          amount: result.amount,
          payment_method: 'mpesa',
          reference_number: result.mpesa_receipt,
          payment_date: new Date().toISOString(),
          notes: `M-Pesa receipt: ${result.mpesa_receipt}`,
        })

        // Get updated balance
        const { data: allPayments } = await supabase
          .from('payments').select('amount').eq('invoice_id', txn.invoice_id)
        const totalPaid = (allPayments || []).reduce((s, p) => s + p.amount, 0)
        const balanceDue = Math.max(0, (invoice?.total_amount as number || 0) - totalPaid)

        // Update invoice
        await supabase.from('invoices').update({
          amount_paid: totalPaid,
          balance_due: balanceDue,
          status: balanceDue <= 0 ? 'paid' : 'partial',
        }).eq('id', txn.invoice_id)

        // Send WhatsApp/SMS receipt to patient
        if (patient?.phone) {
          const clinicName = process.env.NEXT_PUBLIC_CLINIC_NAME || 'Dental Clinic'
          const waResult = await sendPaymentReceipt({
            patient_name: `${patient.first_name} ${patient.last_name}`,
            patient_phone: patient.phone,
            invoice_number: invoice.invoice_number as string,
            amount_paid: result.amount,
            payment_method: `M-Pesa (${result.mpesa_receipt})`,
            balance_due: balanceDue,
            clinic_name: clinicName,
          })

          if (!waResult.success) {
            await smsPaymentReceived({
              patient_name: patient.first_name,
              patient_phone: patient.phone,
              amount: result.amount,
              invoice: invoice.invoice_number as string,
              balance: balanceDue,
              clinic_name: clinicName,
            })
          }
        }
      }
    }

    // Safaricom requires 200 OK
    return NextResponse.json({ ResultCode: 0, ResultDesc: 'Accepted' })
  } catch (err) {
    console.error('M-Pesa callback error:', err)
    return NextResponse.json({ ResultCode: 0, ResultDesc: 'Accepted' }) // always 200
  }
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const checkoutRequestId = searchParams.get('checkout_request_id')

  if (!checkoutRequestId) {
    return NextResponse.json({ error: 'Missing checkout_request_id' }, { status: 400 })
  }

  const result = await queryStkPushStatus(checkoutRequestId)
  return NextResponse.json(result)
}
