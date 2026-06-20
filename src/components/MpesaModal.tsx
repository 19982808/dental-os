'use client'
// ============================================================
// MPESA PAYMENT MODAL
// ============================================================
import { useState, useEffect } from 'react'

interface MpesaPaymentModalProps {
  invoice: {
    id: string
    invoice_number: string
    balance_due: number
    patient_name: string
    patient_phone?: string
  }
  onClose: () => void
  onSuccess: (receipt: string) => void
}

type PaymentStep = 'form' | 'waiting' | 'success' | 'failed'

export default function MpesaPaymentModal({ invoice, onClose, onSuccess }: MpesaPaymentModalProps) {
  const [phone, setPhone] = useState(invoice.patient_phone || '')
  const [amount, setAmount] = useState(invoice.balance_due.toString())
  const [step, setStep] = useState<PaymentStep>('form')
  const [checkoutId, setCheckoutId] = useState('')
  const [receipt, setReceipt] = useState('')
  const [error, setError] = useState('')
  const [pollCount, setPollCount] = useState(0)

  // Poll for payment status after STK push
  useEffect(() => {
    if (step !== 'waiting' || !checkoutId) return

    const interval = setInterval(async () => {
      setPollCount(c => c + 1)

      const res = await fetch(`/api/mpesa?checkout_request_id=${checkoutId}`)
      const data = await res.json()

      if (data.success) {
        setReceipt(data.receipt || checkoutId)
        setStep('success')
        clearInterval(interval)
        onSuccess(data.receipt || checkoutId)
      } else if (pollCount > 12) {
        // 12 × 5s = 60s timeout
        setStep('failed')
        setError('Payment timed out. Ask patient to check M-Pesa and try again.')
        clearInterval(interval)
      }
    }, 5000)

    return () => clearInterval(interval)
  }, [step, checkoutId, pollCount, onSuccess])

  async function initiatePayment() {
    if (!phone || !amount) return
    setError('')
    setStep('waiting')

    const res = await fetch('/api/mpesa', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        invoice_id: invoice.id,
        phone,
        amount: parseFloat(amount),
        invoice_number: invoice.invoice_number,
        patient_name: invoice.patient_name,
      }),
    })

    const data = await res.json()

    if (data.success) {
      setCheckoutId(data.checkout_request_id)
    } else {
      setStep('failed')
      setError(data.error || 'STK push failed. Check M-Pesa configuration.')
    }
  }

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-green-600 to-green-700 px-6 py-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
                <span className="text-xl">💚</span>
              </div>
              <div>
                <div className="font-bold text-white">Pay via M-Pesa</div>
                <div className="text-xs text-green-200">Lipa Na M-Pesa Online</div>
              </div>
            </div>
            <button onClick={onClose} className="text-white/70 hover:text-white text-xl">✕</button>
          </div>
        </div>

        <div className="p-6">
          {/* Invoice info */}
          <div className="bg-gray-50 rounded-xl p-4 mb-5">
            <div className="flex justify-between text-sm mb-1">
              <span className="text-gray-500">Invoice</span>
              <span className="font-mono font-medium">{invoice.invoice_number}</span>
            </div>
            <div className="flex justify-between text-sm mb-1">
              <span className="text-gray-500">Patient</span>
              <span className="font-medium">{invoice.patient_name}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Balance Due</span>
              <span className="font-bold text-red-600">KES {invoice.balance_due.toLocaleString()}</span>
            </div>
          </div>

          {/* FORM STATE */}
          {step === 'form' && (
            <div className="space-y-4">
              <div>
                <label className="text-xs font-medium text-gray-700 block mb-1.5">
                  Patient M-Pesa Phone Number
                </label>
                <input
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                  placeholder="0712 345 678"
                  className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                />
                <div className="text-xs text-gray-400 mt-1">Enter the number registered with M-Pesa</div>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-700 block mb-1.5">Amount (KES)</label>
                <input
                  type="number"
                  value={amount}
                  onChange={e => setAmount(e.target.value)}
                  max={invoice.balance_due}
                  className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                />
                <div className="text-xs text-gray-400 mt-1">Can be partial payment</div>
              </div>
              {error && (
                <div className="bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl px-4 py-3">
                  {error}
                </div>
              )}
              <button
                onClick={initiatePayment}
                disabled={!phone || !amount}
                className="w-full py-3 bg-green-600 text-white font-semibold rounded-xl hover:bg-green-700 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <span>💚</span>
                Send STK Push to Patient
              </button>
              <div className="text-xs text-gray-400 text-center">
                Patient will receive an M-Pesa prompt on their phone
              </div>
            </div>
          )}

          {/* WAITING STATE */}
          {step === 'waiting' && (
            <div className="text-center py-6">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <div className="w-8 h-8 border-4 border-green-600/30 border-t-green-600 rounded-full animate-spin" />
              </div>
              <div className="font-semibold text-gray-900 mb-2">Waiting for M-Pesa Payment</div>
              <div className="text-sm text-gray-500 mb-4">
                M-Pesa prompt sent to <strong>{phone}</strong>.<br />
                Ask the patient to enter their M-Pesa PIN.
              </div>
              <div className="flex justify-center gap-1 mb-4">
                {[0,1,2].map(i => (
                  <div key={i} className="w-2 h-2 bg-green-500 rounded-full animate-bounce" style={{ animationDelay: `${i * 0.2}s` }} />
                ))}
              </div>
              <div className="text-xs text-gray-400">
                Checking payment status... ({pollCount * 5}s elapsed)
              </div>
              <div className="text-xs text-gray-400 mt-1">Timeout after 60 seconds</div>
            </div>
          )}

          {/* SUCCESS STATE */}
          {step === 'success' && (
            <div className="text-center py-6">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-4xl">✅</span>
              </div>
              <div className="font-bold text-gray-900 mb-1">Payment Successful!</div>
              <div className="text-sm text-gray-500 mb-3">
                KES {parseFloat(amount).toLocaleString()} received
              </div>
              {receipt && (
                <div className="bg-green-50 rounded-xl px-4 py-3 mb-4">
                  <div className="text-xs text-gray-500 mb-1">M-Pesa Receipt</div>
                  <div className="font-mono font-bold text-green-700">{receipt}</div>
                </div>
              )}
              <div className="text-xs text-green-600">
                💬 WhatsApp receipt sent to patient automatically
              </div>
              <button
                onClick={onClose}
                className="mt-4 w-full py-2 bg-gray-100 text-gray-700 text-sm font-medium rounded-xl hover:bg-gray-200"
              >
                Close
              </button>
            </div>
          )}

          {/* FAILED STATE */}
          {step === 'failed' && (
            <div className="text-center py-6">
              <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-4xl">❌</span>
              </div>
              <div className="font-bold text-gray-900 mb-2">Payment Failed</div>
              <div className="text-sm text-red-600 mb-4">{error}</div>
              <div className="flex gap-2">
                <button
                  onClick={() => { setStep('form'); setError(''); setPollCount(0) }}
                  className="flex-1 py-2 bg-gray-100 text-gray-700 text-sm font-medium rounded-xl hover:bg-gray-200"
                >
                  Try Again
                </button>
                <button
                  onClick={onClose}
                  className="flex-1 py-2 bg-gray-100 text-gray-700 text-sm font-medium rounded-xl hover:bg-gray-200"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
