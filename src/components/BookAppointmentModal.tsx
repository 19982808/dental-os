'use client'
// ============================================================
// APPOINTMENT BOOKING MODAL — with real slot availability
// ============================================================
import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase'

interface BookAppointmentModalProps {
  onClose: () => void
  onSuccess: () => void
  preselectedPatientId?: string
}

interface TimeSlot {
  time: string
  available: boolean
  datetime: string
}

interface Employee {
  id: string
  first_name: string
  last_name: string
  role: string
}

interface Patient {
  id: string
  first_name: string
  last_name: string
  phone: string
  patient_number: string
}

const PROCEDURE_TYPES = [
  'General Consultation', 'Emergency', 'Dental Cleaning',
  'Composite Filling', 'Root Canal Treatment', 'Tooth Extraction',
  'Surgical Extraction', 'Crown Fitting', 'Crown Prep',
  'Dental Implant', 'Orthodontic Adjustment', 'OPG X-Ray',
  'IOPA X-Ray', 'Whitening', 'Veneer', 'Denture Fitting',
  'Scaling & Root Planing', 'Fluoride Treatment', 'Other',
]

const DURATION_OPTIONS = [15, 30, 45, 60, 90, 120]

export default function BookAppointmentModal({ onClose, onSuccess, preselectedPatientId }: BookAppointmentModalProps) {
  const supabase = createClient()
  const [step, setStep] = useState(1) // 1=patient, 2=date/dentist, 3=slot, 4=confirm

  const [patients, setPatients] = useState<Patient[]>([])
  const [dentists, setDentists] = useState<Employee[]>([])
  const [slots, setSlots] = useState<TimeSlot[]>([])

  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null)
  const [selectedDentist, setSelectedDentist] = useState('')
  const [selectedDate, setSelectedDate] = useState('')
  const [selectedSlot, setSelectedSlot] = useState<TimeSlot | null>(null)
  const [duration, setDuration] = useState(30)
  const [type, setType] = useState('General Consultation')
  const [chiefComplaint, setChiefComplaint] = useState('')
  const [sendConfirmation, setSendConfirmation] = useState(true)
  const [patientSearch, setPatientSearch] = useState('')

  const [loadingSlots, setLoadingSlots] = useState(false)
  const [booking, setBooking] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    // Load dentists
    supabase.from('employees')
      .select('id, first_name, last_name, role')
      .in('role', ['dentist', 'orthodontist', 'oral_surgeon', 'periodontist', 'endodontist', 'pedodontist', 'prosthodontist', 'hygienist'])
      .eq('is_active', true)
      .then(({ data }) => setDentists(data || []))

    // If preselected patient
    if (preselectedPatientId) {
      supabase.from('patients').select('*').eq('id', preselectedPatientId).single()
        .then(({ data }) => { if (data) { setSelectedPatient(data); setStep(2) } })
    }
  }, [preselectedPatientId])

  useEffect(() => {
    if (!patientSearch || patientSearch.length < 2) { setPatients([]); return }
    const timer = setTimeout(async () => {
      const { data } = await supabase.from('patients')
        .select('id, first_name, last_name, phone, patient_number')
        .or(`first_name.ilike.%${patientSearch}%,last_name.ilike.%${patientSearch}%,phone.ilike.%${patientSearch}%`)
        .limit(6)
      setPatients(data || [])
    }, 300)
    return () => clearTimeout(timer)
  }, [patientSearch])

  useEffect(() => {
    if (!selectedDate || !selectedDentist) return
    setLoadingSlots(true)
    setSelectedSlot(null)

    fetch(`/api/appointments?date=${selectedDate}&dentist_id=${selectedDentist}&duration=${duration}`)
      .then(r => r.json())
      .then(data => { setSlots(data.slots || []); setLoadingSlots(false) })
      .catch(() => setLoadingSlots(false))
  }, [selectedDate, selectedDentist, duration])

  async function bookAppointment() {
    if (!selectedPatient || !selectedSlot || !selectedDentist) return
    setBooking(true)
    setError('')

    const res = await fetch('/api/appointments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        patient_id: selectedPatient.id,
        dentist_id: selectedDentist,
        scheduled_at: selectedSlot.datetime,
        duration_mins: duration,
        type,
        chief_complaint: chiefComplaint,
        send_confirmation: sendConfirmation,
      }),
    })
    const data = await res.json()

    if (data.success) {
      onSuccess()
    } else {
      setError(data.error || 'Booking failed')
      setBooking(false)
    }
  }

  const minDate = new Date().toISOString().split('T')[0]
  const selectedDentistObj = dentists.find(d => d.id === selectedDentist)

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-6 py-5 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h2 className="font-bold text-gray-900 text-lg">Book Appointment</h2>
            <div className="flex gap-1 mt-2">
              {[1,2,3,4].map(s => (
                <div key={s} className={`h-1.5 rounded-full transition-all ${s <= step ? 'bg-blue-600 w-8' : 'bg-gray-200 w-4'}`} />
              ))}
            </div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl">✕</button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl px-4 py-3 mb-4">{error}</div>
          )}

          {/* STEP 1: Select Patient */}
          {step === 1 && (
            <div className="space-y-4">
              <h3 className="font-semibold text-gray-900">Select Patient</h3>
              <input
                value={patientSearch}
                onChange={e => setPatientSearch(e.target.value)}
                placeholder="Search by name, phone, or patient number..."
                className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                autoFocus
              />
              {patients.length > 0 && (
                <div className="border border-gray-200 rounded-xl divide-y divide-gray-100 overflow-hidden">
                  {patients.map(p => (
                    <button
                      key={p.id}
                      onClick={() => { setSelectedPatient(p); setStep(2) }}
                      className="w-full flex items-center gap-3 px-4 py-3 hover:bg-blue-50 text-left"
                    >
                      <div className="w-9 h-9 bg-blue-100 rounded-full flex items-center justify-center text-sm font-bold text-blue-700 flex-shrink-0">
                        {p.first_name[0]}{p.last_name[0]}
                      </div>
                      <div>
                        <div className="font-medium text-sm text-gray-900">{p.first_name} {p.last_name}</div>
                        <div className="text-xs text-gray-500">{p.patient_number} · {p.phone}</div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
              {patientSearch.length >= 2 && patients.length === 0 && (
                <div className="text-center py-8 text-gray-400">
                  <div className="text-3xl mb-2">👤</div>
                  <div className="text-sm">No patients found</div>
                  <button className="mt-2 text-sm text-blue-600 hover:underline">+ Register New Patient</button>
                </div>
              )}
            </div>
          )}

          {/* STEP 2: Date, Dentist, Type */}
          {step === 2 && (
            <div className="space-y-4">
              <div className="flex items-center gap-3 p-3 bg-blue-50 rounded-xl">
                <div className="w-9 h-9 bg-blue-100 rounded-full flex items-center justify-center text-sm font-bold text-blue-700">
                  {selectedPatient?.first_name[0]}{selectedPatient?.last_name[0]}
                </div>
                <div>
                  <div className="font-medium text-sm">{selectedPatient?.first_name} {selectedPatient?.last_name}</div>
                  <div className="text-xs text-gray-500">{selectedPatient?.patient_number}</div>
                </div>
                <button onClick={() => setStep(1)} className="ml-auto text-xs text-blue-600 hover:underline">Change</button>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium text-gray-700 block mb-1.5">Appointment Date *</label>
                  <input
                    type="date"
                    value={selectedDate}
                    onChange={e => setSelectedDate(e.target.value)}
                    min={minDate}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-700 block mb-1.5">Duration</label>
                  <select
                    value={duration}
                    onChange={e => setDuration(Number(e.target.value))}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {DURATION_OPTIONS.map(d => (
                      <option key={d} value={d}>{d} mins{d === 30 ? ' (default)' : ''}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-gray-700 block mb-1.5">Dentist / Provider *</label>
                <select
                  value={selectedDentist}
                  onChange={e => setSelectedDentist(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Select dentist...</option>
                  {dentists.map(d => (
                    <option key={d.id} value={d.id}>Dr. {d.last_name} ({d.role})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-medium text-gray-700 block mb-1.5">Appointment Type *</label>
                <select
                  value={type}
                  onChange={e => setType(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {PROCEDURE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>

              <div>
                <label className="text-xs font-medium text-gray-700 block mb-1.5">Chief Complaint / Notes</label>
                <textarea
                  value={chiefComplaint}
                  onChange={e => setChiefComplaint(e.target.value)}
                  placeholder="Patient's main complaint or reason for visit..."
                  rows={2}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <button
                onClick={() => setStep(3)}
                disabled={!selectedDate || !selectedDentist}
                className="w-full py-3 bg-blue-600 text-white font-semibold rounded-xl hover:bg-blue-700 disabled:opacity-50"
              >
                View Available Slots →
              </button>
            </div>
          )}

          {/* STEP 3: Time Slot */}
          {step === 3 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-gray-900">Select Time Slot</h3>
                <button onClick={() => setStep(2)} className="text-xs text-blue-600 hover:underline">← Back</button>
              </div>
              <div className="text-sm text-gray-500">
                {selectedDate} · Dr. {selectedDentistObj?.last_name} · {duration}min slots
              </div>

              {loadingSlots ? (
                <div className="text-center py-8">
                  <div className="w-8 h-8 border-4 border-blue-600/20 border-t-blue-600 rounded-full animate-spin mx-auto mb-2" />
                  <div className="text-sm text-gray-400">Loading availability...</div>
                </div>
              ) : slots.length === 0 ? (
                <div className="text-center py-8 text-gray-400">
                  <div className="text-3xl mb-2">📅</div>
                  <div className="text-sm">No slots available — clinic may be closed or fully booked</div>
                </div>
              ) : (
                <div className="grid grid-cols-4 gap-2">
                  {slots.map(slot => (
                    <button
                      key={slot.time}
                      onClick={() => slot.available && setSelectedSlot(slot)}
                      disabled={!slot.available}
                      className={`py-2.5 rounded-xl text-sm font-medium transition-all ${
                        !slot.available
                          ? 'bg-gray-100 text-gray-300 cursor-not-allowed line-through'
                          : selectedSlot?.time === slot.time
                            ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/30'
                            : 'bg-gray-50 text-gray-700 hover:bg-blue-50 hover:text-blue-700 border border-gray-200'
                      }`}
                    >
                      {slot.time}
                    </button>
                  ))}
                </div>
              )}

              <button
                onClick={() => setStep(4)}
                disabled={!selectedSlot}
                className="w-full py-3 bg-blue-600 text-white font-semibold rounded-xl hover:bg-blue-700 disabled:opacity-50"
              >
                Continue →
              </button>
            </div>
          )}

          {/* STEP 4: Confirm */}
          {step === 4 && (
            <div className="space-y-4">
              <h3 className="font-semibold text-gray-900">Confirm Appointment</h3>

              <div className="bg-gray-50 rounded-xl p-5 space-y-3">
                {[
                  { label: 'Patient', value: `${selectedPatient?.first_name} ${selectedPatient?.last_name}` },
                  { label: 'Phone', value: selectedPatient?.phone || '—' },
                  { label: 'Date', value: selectedDate },
                  { label: 'Time', value: selectedSlot?.time || '' },
                  { label: 'Duration', value: `${duration} minutes` },
                  { label: 'Dentist', value: `Dr. ${selectedDentistObj?.last_name}` },
                  { label: 'Type', value: type },
                  { label: 'Chief Complaint', value: chiefComplaint || '—' },
                ].map(({ label, value }) => (
                  <div key={label} className="flex justify-between text-sm">
                    <span className="text-gray-500">{label}</span>
                    <span className="font-medium text-gray-900">{value}</span>
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-3 p-4 bg-green-50 rounded-xl border border-green-200">
                <input
                  type="checkbox"
                  id="sendConfirm"
                  checked={sendConfirmation}
                  onChange={e => setSendConfirmation(e.target.checked)}
                  className="rounded text-green-600"
                />
                <label htmlFor="sendConfirm" className="text-sm text-green-800 cursor-pointer">
                  💬 Send WhatsApp confirmation to patient immediately
                </label>
              </div>

              <button
                onClick={bookAppointment}
                disabled={booking}
                className="w-full py-3 bg-green-600 text-white font-bold rounded-xl hover:bg-green-700 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {booking ? (
                  <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Booking...</>
                ) : '✅ Confirm Booking'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
