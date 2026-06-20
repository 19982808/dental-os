'use client'
// ============================================================
// NOTIFICATIONS & WHATSAPP SETTINGS PANEL
// ============================================================
import { useState } from 'react'

interface ReminderSetting {
  id: string
  type: string
  label: string
  description: string
  channel: 'whatsapp' | 'sms' | 'both'
  enabled: boolean
  timing: string
}

const defaultSettings: ReminderSetting[] = [
  {
    id: '24h',
    type: 'appointment_reminder_24h',
    label: '24-Hour Appointment Reminder',
    description: 'Sent the day before the appointment via WhatsApp',
    channel: 'whatsapp',
    enabled: true,
    timing: '8:00 AM daily',
  },
  {
    id: '2h',
    type: 'appointment_reminder_2h',
    label: '2-Hour Appointment Reminder',
    description: 'Short SMS reminder 2 hours before appointment',
    channel: 'sms',
    enabled: true,
    timing: 'Automatic (2h before)',
  },
  {
    id: '1week',
    type: 'appointment_reminder_1week',
    label: '1-Week Advance Reminder',
    description: 'Early WhatsApp reminder for complex procedures',
    channel: 'whatsapp',
    enabled: false,
    timing: '8:00 AM, 7 days before',
  },
  {
    id: 'confirmed',
    type: 'appointment_confirmed',
    label: 'Booking Confirmation',
    description: 'Sent immediately when appointment is booked/confirmed',
    channel: 'whatsapp',
    enabled: true,
    timing: 'Instant',
  },
  {
    id: 'cancelled',
    type: 'appointment_cancelled',
    label: 'Cancellation Notice',
    description: 'Notifies patient when appointment is cancelled',
    channel: 'both',
    enabled: true,
    timing: 'Instant',
  },
  {
    id: 'payment_receipt',
    type: 'payment_receipt',
    label: 'Payment Receipt',
    description: 'WhatsApp receipt after each payment (including M-Pesa)',
    channel: 'whatsapp',
    enabled: true,
    timing: 'Instant after payment',
  },
  {
    id: 'balance_due',
    type: 'balance_due',
    label: 'Outstanding Balance Reminder',
    description: 'Weekly reminder for overdue invoices (7+ days)',
    channel: 'whatsapp',
    enabled: true,
    timing: 'Mondays 9:00 AM',
  },
  {
    id: 'post_treatment',
    type: 'post_treatment',
    label: 'Post-Treatment Instructions',
    description: 'Care instructions sent after procedures with quick-reply buttons',
    channel: 'whatsapp',
    enabled: false,
    timing: 'Manual trigger',
  },
]

const channelColors = {
  whatsapp: 'bg-green-100 text-green-700',
  sms: 'bg-blue-100 text-blue-700',
  both: 'bg-purple-100 text-purple-700',
}

const channelIcons = {
  whatsapp: '💬',
  sms: '📱',
  both: '📲',
}

interface TestMessageForm {
  phone: string
  type: string
}

export default function NotificationsSettings() {
  const [settings, setSettings] = useState(defaultSettings)
  const [testForm, setTestForm] = useState<TestMessageForm>({ phone: '', type: 'appointment_confirmed' })
  const [testLoading, setTestLoading] = useState(false)
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null)
  const [saving, setSaving] = useState(false)
  const [activeTab, setActiveTab] = useState<'reminders' | 'whatsapp' | 'mpesa' | 'log'>('reminders')

  function toggleSetting(id: string) {
    setSettings(prev => prev.map(s => s.id === id ? { ...s, enabled: !s.enabled } : s))
  }

  function changeChannel(id: string, channel: ReminderSetting['channel']) {
    setSettings(prev => prev.map(s => s.id === id ? { ...s, channel } : s))
  }

  async function sendTestMessage() {
    if (!testForm.phone) return
    setTestLoading(true)
    setTestResult(null)

    try {
      const res = await fetch('/api/whatsapp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: testForm.type,
          data: {
            patient_name: 'Test Patient',
            patient_phone: testForm.phone,
            appointment_date: 'Monday, 23 June 2026',
            appointment_time: '10:00 AM',
            dentist_name: 'Dr. Test',
            procedure_type: 'Test Appointment',
            clinic_name: 'My Dental Clinic',
            clinic_phone: '0700 000 000',
          },
        }),
      })
      const data = await res.json()
      setTestResult({
        success: data.success,
        message: data.success ? `Sent! Message ID: ${data.message_id}` : `Failed: ${data.error}`,
      })
    } catch {
      setTestResult({ success: false, message: 'Network error — check your API configuration' })
    } finally {
      setTestLoading(false)
    }
  }

  const tabs = [
    { id: 'reminders', label: '🔔 Reminders' },
    { id: 'whatsapp', label: '💬 WhatsApp Setup' },
    { id: 'mpesa', label: '💚 M-Pesa Setup' },
    { id: 'log', label: '📋 Send Log' },
  ] as const

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Notifications & Integrations</h1>
        <p className="text-sm text-gray-500 mt-0.5">Configure WhatsApp reminders, SMS, and M-Pesa payments</p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-200">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-5 py-3 text-sm font-medium border-b-2 transition-colors ${
              activeTab === tab.id
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ── REMINDERS TAB ── */}
      {activeTab === 'reminders' && (
        <div className="space-y-4">
          <div className="bg-green-50 border border-green-200 rounded-xl p-4 flex gap-3">
            <div className="text-green-600 text-xl">💬</div>
            <div>
              <div className="font-medium text-green-800 text-sm">WhatsApp reminders run automatically</div>
              <div className="text-xs text-green-700 mt-0.5">
                Vercel Cron runs every hour. 24h reminders go out at 8 AM daily. 
                WhatsApp is tried first — SMS is the automatic fallback.
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100">
            {settings.map(setting => (
              <div key={setting.id} className="flex items-center gap-4 p-5">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-medium text-gray-900 text-sm">{setting.label}</span>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${channelColors[setting.channel]}`}>
                      {channelIcons[setting.channel]} {setting.channel}
                    </span>
                  </div>
                  <div className="text-xs text-gray-500">{setting.description}</div>
                  <div className="text-xs text-gray-400 mt-0.5">⏰ {setting.timing}</div>
                </div>
                <div className="flex items-center gap-3">
                  <select
                    value={setting.channel}
                    onChange={e => changeChannel(setting.id, e.target.value as ReminderSetting['channel'])}
                    className="text-xs border border-gray-200 rounded-lg px-2 py-1"
                  >
                    <option value="whatsapp">WhatsApp</option>
                    <option value="sms">SMS Only</option>
                    <option value="both">Both</option>
                  </select>
                  {/* Toggle switch */}
                  <button
                    onClick={() => toggleSetting(setting.id)}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      setting.enabled ? 'bg-green-500' : 'bg-gray-300'
                    }`}
                  >
                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                      setting.enabled ? 'translate-x-6' : 'translate-x-1'
                    }`} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end">
            <button
              onClick={() => setSaving(true)}
              disabled={saving}
              className="px-5 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700"
            >
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </div>
      )}

      {/* ── WHATSAPP SETUP TAB ── */}
      {activeTab === 'whatsapp' && (
        <div className="grid grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
            <h2 className="font-semibold text-gray-900">WhatsApp Business API Setup</h2>
            <div className="bg-blue-50 rounded-xl p-4 text-xs text-blue-700 space-y-1">
              <div className="font-medium">📋 Setup steps:</div>
              <div>1. Create app at developers.facebook.com</div>
              <div>2. Add WhatsApp product to your app</div>
              <div>3. Get a test/permanent phone number</div>
              <div>4. Add env vars to .env.local & Vercel</div>
              <div>5. Set webhook URL to: <code className="bg-blue-100 px-1 rounded">/api/whatsapp/webhook</code></div>
              <div>6. Create & get approved message templates</div>
            </div>
            {[
              { label: 'Phone Number ID', env: 'WHATSAPP_PHONE_NUMBER_ID', placeholder: '123456789012345' },
              { label: 'Business Account ID', env: 'WHATSAPP_BUSINESS_ACCOUNT_ID', placeholder: '987654321098765' },
              { label: 'API Token', env: 'WHATSAPP_API_TOKEN', placeholder: 'EAAxxxxxxx...' },
              { label: 'Webhook Verify Token', env: 'WHATSAPP_WEBHOOK_VERIFY_TOKEN', placeholder: 'my-random-secret' },
            ].map((field, i) => (
              <div key={i}>
                <label className="text-xs font-medium text-gray-700 block mb-1">
                  {field.label} <code className="text-gray-400 font-mono">({field.env})</code>
                </label>
                <input
                  placeholder={field.placeholder}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm font-mono"
                />
              </div>
            ))}
            <div className="text-xs text-gray-400">
              ⚠️ These are set in .env.local / Vercel Environment Variables — not stored in the database.
            </div>
          </div>

          <div className="space-y-4">
            {/* Template Setup */}
            <div className="bg-white rounded-xl border border-gray-200 p-6">
              <h2 className="font-semibold text-gray-900 mb-3">Message Templates</h2>
              <p className="text-xs text-gray-500 mb-4">
                These must be created and approved in Meta Business Manager before use. 
                Template names must match exactly.
              </p>
              {[
                { name: 'appointment_reminder', desc: 'Sent 24h before appointment' },
                { name: 'appointment_confirmed', desc: 'Booking confirmation' },
                { name: 'appointment_cancelled', desc: 'Cancellation notice' },
                { name: 'payment_receipt', desc: 'Payment confirmation' },
                { name: 'balance_due', desc: 'Outstanding balance reminder' },
              ].map((t, i) => (
                <div key={i} className="flex items-center gap-3 py-2 border-b border-gray-50 last:border-0">
                  <div className="w-2 h-2 rounded-full bg-gray-300" />
                  <div>
                    <code className="text-xs font-mono text-gray-800">{t.name}</code>
                    <div className="text-xs text-gray-500">{t.desc}</div>
                  </div>
                </div>
              ))}
              <a
                href="https://business.facebook.com/wa/manage/message-templates/"
                target="_blank"
                rel="noopener noreferrer"
                className="block mt-3 text-xs text-blue-600 hover:underline"
              >
                → Open Meta Business Manager to manage templates
              </a>
            </div>

            {/* Test Message */}
            <div className="bg-white rounded-xl border border-gray-200 p-6">
              <h2 className="font-semibold text-gray-900 mb-3">Send Test Message</h2>
              <div className="space-y-3">
                <div>
                  <label className="text-xs font-medium text-gray-700 block mb-1">Phone Number (with country code)</label>
                  <input
                    value={testForm.phone}
                    onChange={e => setTestForm(prev => ({ ...prev, phone: e.target.value }))}
                    placeholder="0712345678 or 254712345678"
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-700 block mb-1">Message Type</label>
                  <select
                    value={testForm.type}
                    onChange={e => setTestForm(prev => ({ ...prev, type: e.target.value }))}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
                  >
                    <option value="appointment_confirmed">Appointment Confirmation</option>
                    <option value="appointment_reminder">24h Reminder</option>
                    <option value="payment_receipt">Payment Receipt</option>
                    <option value="balance_due">Balance Due</option>
                    <option value="custom">Custom Text Message</option>
                  </select>
                </div>
                <button
                  onClick={sendTestMessage}
                  disabled={testLoading || !testForm.phone}
                  className="w-full py-2 bg-green-600 text-white text-sm font-medium rounded-lg hover:bg-green-700 disabled:opacity-50"
                >
                  {testLoading ? 'Sending...' : '💬 Send Test WhatsApp'}
                </button>
                {testResult && (
                  <div className={`p-3 rounded-lg text-xs font-medium ${
                    testResult.success ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'
                  }`}>
                    {testResult.success ? '✅' : '❌'} {testResult.message}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── MPESA TAB ── */}
      {activeTab === 'mpesa' && (
        <div className="grid grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
            <h2 className="font-semibold text-gray-900">M-Pesa Daraja API Setup</h2>
            <div className="bg-green-50 rounded-xl p-4 text-xs text-green-700 space-y-1">
              <div className="font-medium">📋 Setup steps:</div>
              <div>1. Register at developer.safaricom.co.ke</div>
              <div>2. Create app → get Consumer Key & Secret</div>
              <div>3. Apply for Lipa Na M-Pesa (Paybill/Till)</div>
              <div>4. Get your Shortcode and Passkey from Safaricom</div>
              <div>5. Set callback URL to: <code className="bg-green-100 px-1 rounded">/api/mpesa</code></div>
              <div>6. Switch MPESA_ENVIRONMENT to "production" when live</div>
            </div>
            {[
              { label: 'Consumer Key', env: 'MPESA_CONSUMER_KEY', placeholder: 'xxxxxxxxxxxxxxxx' },
              { label: 'Consumer Secret', env: 'MPESA_CONSUMER_SECRET', placeholder: 'xxxxxxxxxxxxxxxx' },
              { label: 'Shortcode (Paybill/Till)', env: 'MPESA_SHORTCODE', placeholder: '174379' },
              { label: 'Lipa Na M-Pesa Passkey', env: 'MPESA_PASSKEY', placeholder: 'bfb279f9aa9...' },
              { label: 'Callback URL', env: 'MPESA_CALLBACK_URL', placeholder: 'https://yourdomain.com/api/mpesa' },
            ].map((field, i) => (
              <div key={i}>
                <label className="text-xs font-medium text-gray-700 block mb-1">
                  {field.label} <code className="text-gray-400 font-mono">({field.env})</code>
                </label>
                <input
                  placeholder={field.placeholder}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm font-mono"
                />
              </div>
            ))}
            <div className="flex items-center gap-2">
              <input type="checkbox" id="sandbox" className="rounded" defaultChecked />
              <label htmlFor="sandbox" className="text-xs text-gray-600">Use Sandbox (testing mode)</label>
            </div>
          </div>

          <div className="space-y-4">
            <div className="bg-white rounded-xl border border-gray-200 p-6">
              <h2 className="font-semibold text-gray-900 mb-3">How M-Pesa Payment Works</h2>
              <div className="space-y-3">
                {[
                  { step: '1', icon: '💳', label: 'Cashier clicks "Pay via M-Pesa"', desc: 'From the invoice payment screen' },
                  { step: '2', icon: '📱', label: 'Patient receives STK Push', desc: 'M-Pesa prompt appears on patient\'s phone' },
                  { step: '3', icon: '🔑', label: 'Patient enters M-Pesa PIN', desc: 'Authorises payment on their phone' },
                  { step: '4', icon: '✅', label: 'Safaricom sends callback', desc: 'Invoice auto-updated, receipt sent via WhatsApp' },
                ].map((item, i) => (
                  <div key={i} className="flex items-start gap-3 p-3 rounded-lg bg-gray-50">
                    <div className="w-6 h-6 rounded-full bg-green-600 text-white text-xs flex items-center justify-center font-bold flex-shrink-0">{item.step}</div>
                    <div>
                      <div className="text-sm font-medium text-gray-900">{item.icon} {item.label}</div>
                      <div className="text-xs text-gray-500">{item.desc}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-xl border border-gray-200 p-6">
              <h2 className="font-semibold text-gray-900 mb-3">Africa's Talking SMS Backup</h2>
              <div className="space-y-3">
                {[
                  { label: 'API Key', env: 'AT_API_KEY', placeholder: 'atsk_xxxxxxx' },
                  { label: 'Username', env: 'AT_USERNAME', placeholder: 'your-username or sandbox' },
                  { label: 'Sender ID', env: 'AT_SENDER_ID', placeholder: 'DENTAL' },
                ].map((field, i) => (
                  <div key={i}>
                    <label className="text-xs font-medium text-gray-700 block mb-1">
                      {field.label} <code className="text-gray-400 font-mono">({field.env})</code>
                    </label>
                    <input
                      placeholder={field.placeholder}
                      className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm font-mono"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── LOG TAB ── */}
      {activeTab === 'log' && (
        <div className="bg-white rounded-xl border border-gray-200">
          <div className="p-4 border-b border-gray-100">
            <h2 className="font-semibold text-gray-900">Notification Send Log</h2>
            <p className="text-xs text-gray-500 mt-0.5">Live data from Supabase notification_log table</p>
          </div>
          <table className="w-full">
            <thead>
              <tr className="text-xs text-gray-500 uppercase border-b border-gray-100">
                <th className="text-left px-5 py-3">Time</th>
                <th className="text-left px-5 py-3">Channel</th>
                <th className="text-left px-5 py-3">Type</th>
                <th className="text-left px-5 py-3">Recipient</th>
                <th className="text-left px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {[
                { time: '08:00', channel: 'whatsapp', type: 'appointment_reminder_24h', phone: '0712 345 678', status: 'sent' },
                { time: '08:01', channel: 'sms', type: 'appointment_reminder_24h', phone: '0723 456 789', status: 'sent' },
                { time: '09:30', channel: 'whatsapp', type: 'payment_receipt', phone: '0734 567 890', status: 'sent' },
                { time: '10:00', channel: 'whatsapp', type: 'appointment_confirmed', phone: '0745 678 901', status: 'failed' },
                { time: '10:00', channel: 'sms', type: 'appointment_confirmed', phone: '0745 678 901', status: 'sent' },
              ].map((log, i) => (
                <tr key={i} className="border-b border-gray-50 hover:bg-gray-50">
                  <td className="px-5 py-3 text-sm text-gray-500 font-mono">{log.time}</td>
                  <td className="px-5 py-3">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${channelColors[log.channel as keyof typeof channelColors] || 'bg-gray-100 text-gray-700'}`}>
                      {channelIcons[log.channel as keyof typeof channelIcons]} {log.channel}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-xs text-gray-600 font-mono">{log.type}</td>
                  <td className="px-5 py-3 text-sm text-gray-700">{log.phone}</td>
                  <td className="px-5 py-3">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${log.status === 'sent' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                      {log.status === 'sent' ? '✅ Sent' : '❌ Failed'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="p-4 text-xs text-gray-400 text-center">
            Connect Supabase to see live notification history
          </div>
        </div>
      )}
    </div>
  )
}
