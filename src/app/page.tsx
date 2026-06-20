'use client'

import { useState, useEffect, useRef } from 'react'

// ============================================================
// TYPES
// ============================================================
type ActiveTab = 'dashboard' | 'patients' | 'appointments' | 'diagnoses' | 'xrays' | 'treatments' | 'billing' | 'inventory' | 'employees' | 'ai' | 'reports'

interface StatsCard {
  label: string
  value: string | number
  icon: string
  color: string
  change?: string
}

interface Patient {
  id: string
  patient_number: string
  name: string
  phone: string
  age: number
  last_visit: string
  balance: number
  status: string
}

interface Appointment {
  id: string
  time: string
  patient: string
  dentist: string
  type: string
  status: 'scheduled' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled'
  duration: number
}

interface InventoryAlert {
  name: string
  current: number
  minimum: number
  unit: string
  status: 'low' | 'out'
}

interface AIMessage {
  role: 'user' | 'assistant'
  content: string
  timestamp: string
}

// ============================================================
// MOCK DATA (replace with Supabase calls)
// ============================================================
const mockPatients: Patient[] = [
  { id: '1', patient_number: 'PT-00001', name: 'Amina Wanjiku', phone: '0712 345 678', age: 34, last_visit: '2024-01-10', balance: 0, status: 'active' },
  { id: '2', patient_number: 'PT-00002', name: 'James Ochieng', phone: '0723 456 789', age: 28, last_visit: '2024-01-08', balance: 4500, status: 'active' },
  { id: '3', patient_number: 'PT-00003', name: 'Fatuma Hassan', phone: '0734 567 890', age: 45, last_visit: '2024-01-05', balance: 0, status: 'active' },
  { id: '4', patient_number: 'PT-00004', name: 'Peter Kamau', phone: '0745 678 901', age: 52, last_visit: '2023-12-20', balance: 12000, status: 'active' },
  { id: '5', patient_number: 'PT-00005', name: 'Grace Mutuku', phone: '0756 789 012', age: 23, last_visit: '2024-01-12', balance: 0, status: 'active' },
]

const mockAppointments: Appointment[] = [
  { id: '1', time: '08:30', patient: 'Amina Wanjiku', dentist: 'Dr. Kipchoge', type: 'Consultation', status: 'completed', duration: 30 },
  { id: '2', time: '09:00', patient: 'James Ochieng', dentist: 'Dr. Kipchoge', type: 'Root Canal', status: 'in_progress', duration: 90 },
  { id: '3', time: '10:30', patient: 'Fatuma Hassan', dentist: 'Dr. Auma', type: 'Cleaning', status: 'confirmed', duration: 45 },
  { id: '4', time: '11:30', patient: 'Peter Kamau', dentist: 'Dr. Kipchoge', type: 'Crown Fitting', status: 'scheduled', duration: 60 },
  { id: '5', time: '14:00', patient: 'Grace Mutuku', dentist: 'Dr. Auma', type: 'Extraction', status: 'scheduled', duration: 30 },
  { id: '6', time: '15:00', patient: 'David Njoroge', dentist: 'Dr. Kipchoge', type: 'OPG X-Ray', status: 'scheduled', duration: 20 },
]

const inventoryAlerts: InventoryAlert[] = [
  { name: 'Lidocaine 2% Cartridges', current: 12, minimum: 50, unit: 'cartridges', status: 'low' },
  { name: 'Composite Resin (A2)', current: 0, minimum: 5, unit: 'syringes', status: 'out' },
  { name: 'Surgical Gloves (M)', current: 45, minimum: 100, unit: 'pairs', status: 'low' },
  { name: 'Dental Floss', current: 3, minimum: 20, unit: 'rolls', status: 'low' },
]

const teethChart = [
  [18,17,16,15,14,13,12,11, 21,22,23,24,25,26,27,28],
  [48,47,46,45,44,43,42,41, 31,32,33,34,35,36,37,38],
]

const toothConditions: Record<number, string> = {
  16: 'crown', 36: 'filling', 26: 'missing', 11: 'filling', 46: 'rct'
}

// ============================================================
// UTILITY
// ============================================================
function cn(...classes: (string | boolean | undefined)[]) {
  return classes.filter(Boolean).join(' ')
}

function statusColor(status: Appointment['status']) {
  const map: Record<string, string> = {
    scheduled: 'bg-gray-100 text-gray-700',
    confirmed: 'bg-blue-100 text-blue-700',
    in_progress: 'bg-yellow-100 text-yellow-700',
    completed: 'bg-green-100 text-green-700',
    cancelled: 'bg-red-100 text-red-700',
  }
  return map[status] || 'bg-gray-100 text-gray-700'
}

function toothColor(t: number) {
  const c = toothConditions[t]
  if (!c) return '#ffffff'
  if (c === 'crown') return '#fbbf24'
  if (c === 'filling') return '#60a5fa'
  if (c === 'missing') return '#f87171'
  if (c === 'rct') return '#a78bfa'
  return '#ffffff'
}

// ============================================================
// COMPONENTS
// ============================================================
function Sidebar({ active, setActive }: { active: ActiveTab; setActive: (t: ActiveTab) => void }) {
  const navItems: { id: ActiveTab; label: string; icon: string }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: '🏠' },
    { id: 'patients', label: 'Patients', icon: '👥' },
    { id: 'appointments', label: 'Appointments', icon: '📅' },
    { id: 'diagnoses', label: 'Diagnoses', icon: '🔬' },
    { id: 'xrays', label: 'X-Rays & Imaging', icon: '🩻' },
    { id: 'treatments', label: 'Treatment Plans', icon: '📋' },
    { id: 'billing', label: 'Billing & Payments', icon: '💳' },
    { id: 'inventory', label: 'Inventory', icon: '📦' },
    { id: 'employees', label: 'Employees', icon: '👨‍⚕️' },
    { id: 'ai', label: 'AI Brain', icon: '🤖' },
    { id: 'reports', label: 'Reports', icon: '📊' },
  ]

  return (
    <div className="w-64 bg-slate-900 text-white h-screen flex flex-col fixed left-0 top-0 z-40">
      <div className="p-5 border-b border-slate-700">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-500 rounded-xl flex items-center justify-center text-xl">🦷</div>
          <div>
            <div className="font-bold text-sm">DentalOS</div>
            <div className="text-xs text-slate-400">Clinic Management</div>
          </div>
        </div>
      </div>
      <nav className="flex-1 overflow-y-auto py-4">
        {navItems.map(item => (
          <button
            key={item.id}
            onClick={() => setActive(item.id)}
            className={cn(
              'w-full flex items-center gap-3 px-5 py-3 text-sm text-left transition-colors',
              active === item.id
                ? 'bg-blue-600 text-white font-medium'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            )}
          >
            <span className="text-base">{item.icon}</span>
            {item.label}
          </button>
        ))}
      </nav>
      <div className="p-4 border-t border-slate-700">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center text-sm font-bold">DK</div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium truncate">Dr. Kipchoge</div>
            <div className="text-xs text-slate-400">Dentist</div>
          </div>
        </div>
      </div>
    </div>
  )
}

function StatCard({ stat }: { stat: StatsCard }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5 flex items-center gap-4 hover:shadow-md transition-shadow">
      <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-2xl ${stat.color}`}>
        {stat.icon}
      </div>
      <div className="flex-1">
        <div className="text-2xl font-bold text-gray-900">{stat.value}</div>
        <div className="text-sm text-gray-500">{stat.label}</div>
        {stat.change && <div className="text-xs text-green-600 font-medium mt-0.5">{stat.change}</div>}
      </div>
    </div>
  )
}

// ============================================================
// VIEWS
// ============================================================
function DashboardView() {
  const stats: StatsCard[] = [
    { label: "Today's Appointments", value: 6, icon: '📅', color: 'bg-blue-50', change: '+2 from yesterday' },
    { label: 'Total Patients', value: '1,247', icon: '👥', color: 'bg-green-50', change: '+8 this week' },
    { label: 'Monthly Revenue', value: 'KES 284,500', icon: '💰', color: 'bg-yellow-50', change: '+12% vs last month' },
    { label: 'Pending Invoices', value: 23, icon: '📄', color: 'bg-red-50', change: 'KES 156,000 due' },
    { label: 'Low Stock Items', value: 4, icon: '⚠️', color: 'bg-orange-50', change: 'Needs reorder' },
    { label: 'Active Treatments', value: 38, icon: '🔧', color: 'bg-purple-50' },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Good morning, Dr. Kipchoge 👋</h1>
        <p className="text-gray-500 text-sm mt-1">Thursday, 18 June 2026 — You have 6 appointments today</p>
      </div>

      <div className="grid grid-cols-3 gap-4">
        {stats.map((s, i) => <StatCard key={i} stat={s} />)}
      </div>

      <div className="grid grid-cols-2 gap-6">
        {/* Today's Schedule */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="font-semibold text-gray-900 mb-4">Today's Schedule</h2>
          <div className="space-y-3">
            {mockAppointments.map(apt => (
              <div key={apt.id} className="flex items-center gap-3 p-3 rounded-lg hover:bg-gray-50">
                <div className="text-sm font-mono font-medium text-gray-600 w-12">{apt.time}</div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-gray-900 truncate">{apt.patient}</div>
                  <div className="text-xs text-gray-500">{apt.type} · {apt.dentist}</div>
                </div>
                <span className={cn('text-xs px-2 py-1 rounded-full font-medium', statusColor(apt.status))}>
                  {apt.status.replace('_', ' ')}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          {/* Inventory Alerts */}
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <h2 className="font-semibold text-gray-900 mb-4">⚠️ Inventory Alerts</h2>
            <div className="space-y-2">
              {inventoryAlerts.map((item, i) => (
                <div key={i} className="flex items-center gap-3 p-2 rounded-lg bg-gray-50">
                  <div className={cn(
                    'w-2 h-2 rounded-full',
                    item.status === 'out' ? 'bg-red-500' : 'bg-yellow-500'
                  )} />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-gray-900 truncate">{item.name}</div>
                    <div className="text-xs text-gray-500">{item.current} / {item.minimum} {item.unit}</div>
                  </div>
                  <span className={cn('text-xs px-2 py-0.5 rounded font-medium', 
                    item.status === 'out' ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-700'
                  )}>
                    {item.status === 'out' ? 'Out of Stock' : 'Low Stock'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Quick Actions */}
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <h2 className="font-semibold text-gray-900 mb-4">Quick Actions</h2>
            <div className="grid grid-cols-2 gap-2">
              {[
                { label: 'New Patient', icon: '➕', color: 'bg-blue-50 hover:bg-blue-100 text-blue-700' },
                { label: 'Book Appointment', icon: '📅', color: 'bg-green-50 hover:bg-green-100 text-green-700' },
                { label: 'Create Invoice', icon: '💳', color: 'bg-yellow-50 hover:bg-yellow-100 text-yellow-700' },
                { label: 'AI Diagnosis', icon: '🤖', color: 'bg-purple-50 hover:bg-purple-100 text-purple-700' },
              ].map((action, i) => (
                <button key={i} className={cn('p-3 rounded-lg text-sm font-medium text-left transition-colors', action.color)}>
                  <div className="text-lg mb-1">{action.icon}</div>
                  {action.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function PatientsView() {
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)

  const filtered = mockPatients.filter(p =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    p.patient_number.includes(search) ||
    p.phone.includes(search)
  )

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Patients</h1>
          <p className="text-sm text-gray-500 mt-0.5">1,247 registered patients</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 flex items-center gap-2"
        >
          ➕ New Patient
        </button>
      </div>

      <div className="bg-white rounded-xl border border-gray-200">
        <div className="p-4 border-b border-gray-100">
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search by name, ID, or phone..."
            className="w-full px-4 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <table className="w-full">
          <thead>
            <tr className="text-xs text-gray-500 uppercase tracking-wide border-b border-gray-100">
              <th className="text-left px-5 py-3">Patient</th>
              <th className="text-left px-5 py-3">Phone</th>
              <th className="text-left px-5 py-3">Age</th>
              <th className="text-left px-5 py-3">Last Visit</th>
              <th className="text-left px-5 py-3">Balance</th>
              <th className="text-left px-5 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map(p => (
              <tr key={p.id} className="border-b border-gray-50 hover:bg-gray-50 transition-colors">
                <td className="px-5 py-4">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 bg-blue-100 rounded-full flex items-center justify-center text-sm font-bold text-blue-700">
                      {p.name.split(' ').map(n => n[0]).join('')}
                    </div>
                    <div>
                      <div className="font-medium text-sm text-gray-900">{p.name}</div>
                      <div className="text-xs text-gray-500">{p.patient_number}</div>
                    </div>
                  </div>
                </td>
                <td className="px-5 py-4 text-sm text-gray-600">{p.phone}</td>
                <td className="px-5 py-4 text-sm text-gray-600">{p.age} yrs</td>
                <td className="px-5 py-4 text-sm text-gray-600">{p.last_visit}</td>
                <td className="px-5 py-4">
                  <span className={cn('text-sm font-medium', p.balance > 0 ? 'text-red-600' : 'text-green-600')}>
                    {p.balance > 0 ? `KES ${p.balance.toLocaleString()}` : 'Cleared'}
                  </span>
                </td>
                <td className="px-5 py-4">
                  <div className="flex items-center gap-2">
                    <button className="text-xs px-2 py-1 bg-blue-50 text-blue-700 rounded hover:bg-blue-100">View</button>
                    <button className="text-xs px-2 py-1 bg-green-50 text-green-700 rounded hover:bg-green-100">Book</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200 flex items-center justify-between">
              <h2 className="text-lg font-bold">Register New Patient</h2>
              <button onClick={() => setShowForm(false)} className="text-gray-400 hover:text-gray-600 text-xl">✕</button>
            </div>
            <div className="p-6 grid grid-cols-2 gap-4">
              {[
                { label: 'First Name *', placeholder: 'e.g. Amina', required: true },
                { label: 'Last Name *', placeholder: 'e.g. Wanjiku', required: true },
                { label: 'Phone *', placeholder: '0712 345 678', required: true },
                { label: 'Email', placeholder: 'patient@email.com', required: false },
                { label: 'Date of Birth', placeholder: 'YYYY-MM-DD', required: false },
                { label: 'ID / Passport', placeholder: 'National ID number', required: false },
                { label: 'Occupation', placeholder: 'Teacher, Engineer...', required: false },
                { label: 'Insurance Provider', placeholder: 'NHIF, AAR, ...', required: false },
              ].map((field, i) => (
                <div key={i}>
                  <label className="block text-xs font-medium text-gray-700 mb-1">{field.label}</label>
                  <input
                    placeholder={field.placeholder}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              ))}
              <div className="col-span-2">
                <label className="block text-xs font-medium text-gray-700 mb-1">Allergies (comma separated)</label>
                <input
                  placeholder="Penicillin, Latex, Aspirin..."
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-medium text-gray-700 mb-1">Medical History / Chronic Conditions</label>
                <textarea
                  placeholder="Diabetes, hypertension, heart disease..."
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                />
              </div>
            </div>
            <div className="p-6 border-t border-gray-200 flex justify-end gap-3">
              <button onClick={() => setShowForm(false)} className="px-4 py-2 border border-gray-200 text-sm rounded-lg hover:bg-gray-50">Cancel</button>
              <button className="px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700">Register Patient</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function AppointmentsView() {
  const [view, setView] = useState<'list' | 'calendar'>('list')

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Appointments</h1>
          <p className="text-sm text-gray-500 mt-0.5">Today: 6 appointments</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border border-gray-200 overflow-hidden">
            {(['list', 'calendar'] as const).map(v => (
              <button key={v} onClick={() => setView(v)} className={cn(
                'px-4 py-2 text-sm font-medium capitalize',
                view === v ? 'bg-blue-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'
              )}>{v}</button>
            ))}
          </div>
          <button className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700">
            ➕ Book Appointment
          </button>
        </div>
      </div>

      {view === 'list' && (
        <div className="bg-white rounded-xl border border-gray-200">
          <div className="p-4 border-b border-gray-100 flex gap-2">
            {['All', 'Scheduled', 'Confirmed', 'In Progress', 'Completed', 'Cancelled'].map(f => (
              <button key={f} className={cn(
                'px-3 py-1 text-xs rounded-full font-medium',
                f === 'All' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              )}>{f}</button>
            ))}
          </div>
          <div className="divide-y divide-gray-50">
            {mockAppointments.map(apt => (
              <div key={apt.id} className="flex items-center gap-4 px-5 py-4 hover:bg-gray-50">
                <div className="text-center w-16">
                  <div className="text-lg font-bold text-gray-900">{apt.time}</div>
                  <div className="text-xs text-gray-400">{apt.duration}min</div>
                </div>
                <div className="flex-1">
                  <div className="font-medium text-gray-900">{apt.patient}</div>
                  <div className="text-sm text-gray-500">{apt.type} · {apt.dentist}</div>
                </div>
                <span className={cn('text-xs px-3 py-1 rounded-full font-medium', statusColor(apt.status))}>
                  {apt.status.replace('_', ' ')}
                </span>
                <div className="flex items-center gap-2">
                  <button className="text-xs px-2 py-1 bg-blue-50 text-blue-700 rounded hover:bg-blue-100">Details</button>
                  {apt.status === 'scheduled' && (
                    <button className="text-xs px-2 py-1 bg-green-50 text-green-700 rounded hover:bg-green-100">Confirm</button>
                  )}
                  {apt.status === 'confirmed' && (
                    <button className="text-xs px-2 py-1 bg-yellow-50 text-yellow-700 rounded hover:bg-yellow-100">Start</button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {view === 'calendar' && (
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <div className="text-center py-16 text-gray-400">
            <div className="text-4xl mb-3">📅</div>
            <div className="font-medium">Calendar View</div>
            <div className="text-sm mt-1">Connect to Supabase to see full calendar</div>
          </div>
        </div>
      )}
    </div>
  )
}

function DentalChartView() {
  const [selectedTooth, setSelectedTooth] = useState<number | null>(null)

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-gray-900">Diagnoses & Dental Chart</h1>
      
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <h2 className="font-semibold text-gray-900 mb-4">FDI Dental Chart — Select a tooth</h2>
        
        <div className="flex flex-col items-center gap-2 mb-6">
          {/* Legend */}
          <div className="flex gap-4 text-xs mb-4">
            {[
              { color: '#ffffff', border: '#d1d5db', label: 'Healthy' },
              { color: '#60a5fa', label: 'Filling' },
              { color: '#fbbf24', label: 'Crown' },
              { color: '#f87171', label: 'Missing' },
              { color: '#a78bfa', label: 'RCT' },
              { color: '#34d399', label: 'Planned' },
            ].map(item => (
              <div key={item.label} className="flex items-center gap-1">
                <div className="w-4 h-4 rounded border" style={{ background: item.color, borderColor: item.border || item.color }} />
                <span className="text-gray-600">{item.label}</span>
              </div>
            ))}
          </div>

          <div className="text-xs text-gray-500 mb-1 font-medium">UPPER JAW</div>
          {teethChart.map((row, rowIdx) => (
            <div key={rowIdx}>
              {rowIdx === 1 && <div className="text-xs text-gray-500 my-2 font-medium text-center">LOWER JAW</div>}
              <div className="flex gap-1">
                {row.map(t => (
                  <button
                    key={t}
                    onClick={() => setSelectedTooth(t === selectedTooth ? null : t)}
                    className={cn(
                      'w-10 h-10 rounded-lg border-2 text-xs font-bold transition-all hover:scale-110',
                      selectedTooth === t ? 'border-blue-500 scale-110 shadow-lg' : 'border-gray-200 hover:border-blue-300'
                    )}
                    style={{ background: toothColor(t) }}
                    title={`Tooth ${t}`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        {selectedTooth && (
          <div className="mt-4 p-4 bg-blue-50 rounded-xl border border-blue-200">
            <h3 className="font-semibold text-blue-900 mb-3">Tooth {selectedTooth} — Clinical Record</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-blue-700 block mb-1">Condition</label>
                <select className="w-full border border-blue-200 rounded px-2 py-1 text-sm">
                  <option>Healthy</option>
                  <option>Caries (Cavity)</option>
                  <option>Filling</option>
                  <option>Crown</option>
                  <option>Missing</option>
                  <option>Root Canal Treated</option>
                  <option>Impacted</option>
                  <option>Fractured</option>
                  <option>Periodontal Disease</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-blue-700 block mb-1">Mobility Grade (0-3)</label>
                <input type="number" min={0} max={3} className="w-full border border-blue-200 rounded px-2 py-1 text-sm" />
              </div>
              <div className="col-span-2">
                <label className="text-xs font-medium text-blue-700 block mb-1">Clinical Notes</label>
                <textarea rows={2} className="w-full border border-blue-200 rounded px-2 py-1 text-sm resize-none" placeholder="Clinical observations..." />
              </div>
            </div>
            <div className="mt-3 flex gap-2">
              <button className="px-3 py-1.5 bg-blue-600 text-white text-xs rounded hover:bg-blue-700">Save Record</button>
              <button className="px-3 py-1.5 bg-purple-600 text-white text-xs rounded hover:bg-purple-700">🤖 AI Diagnosis</button>
            </div>
          </div>
        )}
      </div>

      {/* Diagnosis List */}
      <div className="bg-white rounded-xl border border-gray-200 p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold text-gray-900">Active Diagnoses</h2>
          <button className="text-sm px-3 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700">+ Add Diagnosis</button>
        </div>
        <div className="space-y-3">
          {[
            { code: 'K02.1', name: 'Dental caries in dentine', teeth: [36, 46], severity: 'Moderate', ai: true, confidence: 94 },
            { code: 'K04.0', name: 'Pulpitis', teeth: [16], severity: 'Severe', ai: false, confidence: null },
            { code: 'K05.1', name: 'Non-plaque-induced gingival conditions', teeth: [], severity: 'Mild', ai: true, confidence: 78 },
          ].map((d, i) => (
            <div key={i} className="flex items-start gap-4 p-3 rounded-lg bg-gray-50">
              <div className="px-2 py-1 bg-blue-100 text-blue-700 text-xs font-mono rounded">{d.code}</div>
              <div className="flex-1">
                <div className="font-medium text-sm text-gray-900">{d.name}</div>
                <div className="text-xs text-gray-500 mt-0.5">
                  Teeth: {d.teeth.length > 0 ? d.teeth.join(', ') : 'General'} · Severity: {d.severity}
                </div>
              </div>
              {d.ai && (
                <span className="text-xs px-2 py-0.5 bg-purple-100 text-purple-700 rounded-full">
                  🤖 AI {d.confidence}%
                </span>
              )}
              <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium',
                d.severity === 'Severe' ? 'bg-red-100 text-red-700' :
                d.severity === 'Moderate' ? 'bg-yellow-100 text-yellow-700' :
                'bg-green-100 text-green-700'
              )}>{d.severity}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function XraysView() {
  const [analyzing, setAnalyzing] = useState(false)
  const [aiResult, setAiResult] = useState<string | null>(null)
  const [description, setDescription] = useState('')

  async function analyzeXray() {
    if (!description.trim()) return
    setAnalyzing(true)
    setAiResult(null)
    try {
      const res = await fetch('/api/ai/dental', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          session_type: 'xray_analysis',
          message: `Analyze this dental radiograph. Type: OPG. Description: ${description}. Patient age: 35. 
          
Provide findings as a structured clinical report with: 
1. Radiographic Findings (bullet points)
2. Impressions/Diagnosis
3. Recommended Treatment
4. Urgency Level`,
        }),
      })
      const data = await res.json()
      setAiResult(data.response)
    } catch {
      setAiResult('AI analysis unavailable. Please ensure your API key is configured.')
    } finally {
      setAnalyzing(false)
    }
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-gray-900">X-Rays & Imaging</h1>

      <div className="grid grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="font-semibold text-gray-900 mb-4">Upload New X-Ray</h2>
          <div className="space-y-3">
            <div>
              <label className="text-xs font-medium text-gray-700 block mb-1">X-Ray Type</label>
              <select className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm">
                <option value="iopa">IOPA (Intraoral Periapical)</option>
                <option value="opg">OPG (Orthopantomogram)</option>
                <option value="bitewing">Bitewing</option>
                <option value="periapical">Periapical</option>
                <option value="cephalometric">Cephalometric</option>
                <option value="cbct">CBCT (Cone Beam CT)</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-gray-700 block mb-1">Patient</label>
              <input placeholder="Search patient..." className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-700 block mb-1">Teeth (FDI numbers)</label>
              <input placeholder="e.g. 16, 17, 26" className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm" />
            </div>
            <div className="border-2 border-dashed border-gray-200 rounded-lg p-8 text-center cursor-pointer hover:border-blue-300 hover:bg-blue-50 transition-colors">
              <div className="text-3xl mb-2">🩻</div>
              <div className="text-sm font-medium text-gray-600">Click to upload or drag & drop</div>
              <div className="text-xs text-gray-400 mt-1">JPEG, PNG, DICOM — max 20MB</div>
            </div>
            <button className="w-full py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700">
              Upload X-Ray
            </button>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="font-semibold text-gray-900 mb-1">🤖 AI X-Ray Analysis</h2>
          <p className="text-xs text-gray-500 mb-4">Describe the radiographic findings and AI will interpret them</p>
          <div className="space-y-3">
            <textarea
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="Describe what you see: e.g. 'OPG shows periapical radiolucency around tooth 36, reduced bone levels in posterior mandible, impacted lower right wisdom tooth...'"
              rows={6}
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
            <button
              onClick={analyzeXray}
              disabled={analyzing || !description.trim()}
              className="w-full py-2 bg-purple-600 text-white rounded-lg text-sm font-medium hover:bg-purple-700 disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {analyzing ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Analyzing...
                </>
              ) : '🤖 Analyze with AI'}
            </button>
          </div>
          {aiResult && (
            <div className="mt-4 p-4 bg-purple-50 rounded-xl border border-purple-200">
              <div className="font-semibold text-purple-900 text-sm mb-2">AI Radiographic Analysis</div>
              <div className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">{aiResult}</div>
            </div>
          )}
        </div>
      </div>

      {/* X-Ray Gallery */}
      <div className="bg-white rounded-xl border border-gray-200 p-5">
        <h2 className="font-semibold text-gray-900 mb-4">Recent X-Rays</h2>
        <div className="grid grid-cols-4 gap-4">
          {[
            { patient: 'Amina Wanjiku', type: 'OPG', date: '2024-01-10', tooth: 'Full Mouth' },
            { patient: 'James Ochieng', type: 'IOPA', date: '2024-01-08', tooth: '36, 46' },
            { patient: 'Peter Kamau', type: 'CBCT', date: '2024-01-05', tooth: '18, 28' },
            { patient: 'Grace Mutuku', type: 'Bitewing', date: '2024-01-12', tooth: '14-17' },
          ].map((xray, i) => (
            <div key={i} className="rounded-xl border border-gray-200 overflow-hidden hover:shadow-md transition-shadow">
              <div className="h-32 bg-gradient-to-br from-gray-800 to-gray-900 flex items-center justify-center">
                <div className="text-5xl">🩻</div>
              </div>
              <div className="p-3">
                <div className="text-sm font-medium text-gray-900 truncate">{xray.patient}</div>
                <div className="text-xs text-gray-500">{xray.type} · {xray.tooth}</div>
                <div className="text-xs text-gray-400 mt-1">{xray.date}</div>
                <button className="mt-2 text-xs text-blue-600 hover:underline">View + AI Analyze</button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function BillingView() {
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Billing & Payments</h1>
        <button className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700">
          ➕ New Invoice
        </button>
      </div>

      {/* Revenue Cards */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: 'This Month', value: 'KES 284,500', icon: '💰', color: 'bg-green-50 text-green-700' },
          { label: 'Outstanding', value: 'KES 156,000', icon: '⏳', color: 'bg-red-50 text-red-700' },
          { label: 'Paid Today', value: 'KES 24,000', icon: '✅', color: 'bg-blue-50 text-blue-700' },
          { label: 'Insurance Claims', value: 'KES 48,000', icon: '🏥', color: 'bg-purple-50 text-purple-700' },
        ].map((card, i) => (
          <div key={i} className={`rounded-xl p-4 ${card.color.split(' ')[0]}`}>
            <div className="text-2xl mb-1">{card.icon}</div>
            <div className={`text-xl font-bold ${card.color.split(' ')[1]}`}>{card.value}</div>
            <div className="text-sm text-gray-600 mt-0.5">{card.label}</div>
          </div>
        ))}
      </div>

      {/* Invoice Table */}
      <div className="bg-white rounded-xl border border-gray-200">
        <div className="p-4 border-b border-gray-100 flex gap-2">
          {['All', 'Draft', 'Sent', 'Paid', 'Overdue'].map(f => (
            <button key={f} className={cn('px-3 py-1 text-xs rounded-full font-medium',
              f === 'All' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            )}>{f}</button>
          ))}
        </div>
        <table className="w-full">
          <thead>
            <tr className="text-xs text-gray-500 uppercase border-b border-gray-100">
              <th className="text-left px-5 py-3">Invoice #</th>
              <th className="text-left px-5 py-3">Patient</th>
              <th className="text-left px-5 py-3">Date</th>
              <th className="text-left px-5 py-3">Amount</th>
              <th className="text-left px-5 py-3">Paid</th>
              <th className="text-left px-5 py-3">Balance</th>
              <th className="text-left px-5 py-3">Status</th>
              <th className="text-left px-5 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {[
              { inv: 'INV-2024-000001', patient: 'James Ochieng', date: '2024-01-08', amount: 18000, paid: 13500, status: 'partial' },
              { inv: 'INV-2024-000002', patient: 'Peter Kamau', date: '2024-01-05', amount: 46000, paid: 34000, status: 'partial' },
              { inv: 'INV-2024-000003', patient: 'Amina Wanjiku', date: '2024-01-10', amount: 3500, paid: 3500, status: 'paid' },
              { inv: 'INV-2024-000004', patient: 'Fatuma Hassan', date: '2024-01-03', amount: 12000, paid: 0, status: 'overdue' },
              { inv: 'INV-2024-000005', patient: 'Grace Mutuku', date: '2024-01-12', amount: 2000, paid: 2000, status: 'paid' },
            ].map((inv, i) => {
              const balance = inv.amount - inv.paid
              const statusColors: Record<string, string> = {
                paid: 'bg-green-100 text-green-700',
                partial: 'bg-yellow-100 text-yellow-700',
                overdue: 'bg-red-100 text-red-700',
                draft: 'bg-gray-100 text-gray-700',
              }
              return (
                <tr key={i} className="border-b border-gray-50 hover:bg-gray-50">
                  <td className="px-5 py-3 text-sm font-mono text-blue-600">{inv.inv}</td>
                  <td className="px-5 py-3 text-sm font-medium text-gray-900">{inv.patient}</td>
                  <td className="px-5 py-3 text-sm text-gray-500">{inv.date}</td>
                  <td className="px-5 py-3 text-sm font-medium">KES {inv.amount.toLocaleString()}</td>
                  <td className="px-5 py-3 text-sm text-green-600">KES {inv.paid.toLocaleString()}</td>
                  <td className="px-5 py-3 text-sm font-medium text-red-600">
                    {balance > 0 ? `KES ${balance.toLocaleString()}` : '—'}
                  </td>
                  <td className="px-5 py-3">
                    <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium capitalize', statusColors[inv.status])}>
                      {inv.status}
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex gap-1">
                      <button className="text-xs px-2 py-1 bg-blue-50 text-blue-700 rounded">View</button>
                      {balance > 0 && <button className="text-xs px-2 py-1 bg-green-50 text-green-700 rounded">Pay</button>}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function InventoryView() {
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Inventory & Materials</h1>
        <div className="flex gap-2">
          <button className="px-4 py-2 border border-gray-200 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50">
            📤 Export
          </button>
          <button className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700">
            ➕ Add Item
          </button>
        </div>
      </div>

      {/* Alert banner */}
      <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center gap-3">
        <span className="text-red-500 text-lg">⚠️</span>
        <div>
          <div className="font-medium text-red-800 text-sm">4 items need immediate attention</div>
          <div className="text-xs text-red-600 mt-0.5">1 item out of stock, 3 items below minimum level</div>
        </div>
        <button className="ml-auto text-sm text-red-700 font-medium hover:underline">View Alerts</button>
      </div>

      <div className="bg-white rounded-xl border border-gray-200">
        <div className="p-4 border-b border-gray-100 flex items-center gap-3">
          <input placeholder="Search inventory..." className="flex-1 border border-gray-200 rounded-lg px-3 py-2 text-sm" />
          <select className="border border-gray-200 rounded-lg px-3 py-2 text-sm">
            <option>All Categories</option>
            <option>Restorative Materials</option>
            <option>Endodontic Supplies</option>
            <option>Anesthetics</option>
            <option>Surgical Supplies</option>
            <option>X-Ray Supplies</option>
          </select>
          <select className="border border-gray-200 rounded-lg px-3 py-2 text-sm">
            <option>All Status</option>
            <option>In Stock</option>
            <option>Low Stock</option>
            <option>Out of Stock</option>
          </select>
        </div>
        <table className="w-full">
          <thead>
            <tr className="text-xs text-gray-500 uppercase border-b border-gray-100">
              <th className="text-left px-5 py-3">Item</th>
              <th className="text-left px-5 py-3">Category</th>
              <th className="text-left px-5 py-3">Stock</th>
              <th className="text-left px-5 py-3">Min Level</th>
              <th className="text-left px-5 py-3">Unit Cost</th>
              <th className="text-left px-5 py-3">Supplier</th>
              <th className="text-left px-5 py-3">Status</th>
              <th className="text-left px-5 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {[
              { name: 'Lidocaine 2% Cartridges', cat: 'Anesthetics', stock: 12, min: 50, cost: 85, supplier: 'Delta Medical', status: 'low' },
              { name: 'Composite Resin A2 (Filtek Z250)', cat: 'Restorative', stock: 0, min: 5, cost: 2800, supplier: '3M Kenya', status: 'out' },
              { name: 'Surgical Gloves Medium', cat: 'PPE', stock: 45, min: 100, cost: 12, supplier: 'Paramount', status: 'low' },
              { name: 'Endodontic Files #15-40', cat: 'Endodontics', stock: 80, min: 20, cost: 350, supplier: 'Dentsply', status: 'in_stock' },
              { name: 'Alginate Impression Material', cat: 'Impression', stock: 24, min: 10, cost: 1200, supplier: 'GC Corp', status: 'in_stock' },
              { name: 'IOPA X-Ray Films', cat: 'X-Ray', stock: 150, min: 50, cost: 45, supplier: 'Carestream', status: 'in_stock' },
              { name: 'Amoxicillin 500mg (box/20)', cat: 'Medications', stock: 8, min: 15, cost: 180, supplier: 'Beta Healthcare', status: 'low' },
            ].map((item, i) => {
              const statusMap: Record<string, string> = {
                in_stock: 'bg-green-100 text-green-700',
                low: 'bg-yellow-100 text-yellow-700',
                out: 'bg-red-100 text-red-700',
              }
              return (
                <tr key={i} className="border-b border-gray-50 hover:bg-gray-50">
                  <td className="px-5 py-3 text-sm font-medium text-gray-900">{item.name}</td>
                  <td className="px-5 py-3 text-sm text-gray-500">{item.cat}</td>
                  <td className="px-5 py-3 text-sm font-bold">{item.stock}</td>
                  <td className="px-5 py-3 text-sm text-gray-500">{item.min}</td>
                  <td className="px-5 py-3 text-sm">KES {item.cost}</td>
                  <td className="px-5 py-3 text-sm text-gray-500">{item.supplier}</td>
                  <td className="px-5 py-3">
                    <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium', statusMap[item.status])}>
                      {item.status === 'in_stock' ? 'In Stock' : item.status === 'low' ? 'Low Stock' : 'Out of Stock'}
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex gap-1">
                      <button className="text-xs px-2 py-1 bg-blue-50 text-blue-700 rounded">Edit</button>
                      <button className="text-xs px-2 py-1 bg-green-50 text-green-700 rounded">Restock</button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function EmployeesView() {
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Employees</h1>
        <button className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700">
          ➕ Add Employee
        </button>
      </div>
      <div className="grid grid-cols-3 gap-4">
        {[
          { name: 'Dr. Samuel Kipchoge', role: 'Lead Dentist', spec: 'General Dentistry', phone: '0722 111 222', status: 'active', color: 'bg-blue-100 text-blue-700' },
          { name: 'Dr. Auma Otieno', role: 'Dentist', spec: 'Pediatric Dentistry', phone: '0733 222 333', status: 'active', color: 'bg-green-100 text-green-700' },
          { name: 'Dr. Rashid Mwangi', role: 'Orthodontist', spec: 'Orthodontics', phone: '0744 333 444', status: 'active', color: 'bg-purple-100 text-purple-700' },
          { name: 'Nurse Jane Kamau', role: 'Dental Assistant', spec: 'Chairside Assistance', phone: '0755 444 555', status: 'active', color: 'bg-pink-100 text-pink-700' },
          { name: 'Mary Njoki', role: 'Receptionist', spec: 'Front Desk', phone: '0766 555 666', status: 'active', color: 'bg-yellow-100 text-yellow-700' },
          { name: 'David Omondi', role: 'Accountant', spec: 'Finance', phone: '0777 666 777', status: 'active', color: 'bg-orange-100 text-orange-700' },
        ].map((emp, i) => (
          <div key={i} className="bg-white rounded-xl border border-gray-200 p-5 hover:shadow-md transition-shadow">
            <div className="flex items-center gap-3 mb-3">
              <div className={cn('w-12 h-12 rounded-full flex items-center justify-center text-sm font-bold', emp.color)}>
                {emp.name.split(' ').slice(-2).map(n => n[0]).join('')}
              </div>
              <div>
                <div className="font-semibold text-gray-900 text-sm">{emp.name}</div>
                <div className="text-xs text-gray-500">{emp.role}</div>
              </div>
            </div>
            <div className="text-xs text-gray-500 mb-1">🎓 {emp.spec}</div>
            <div className="text-xs text-gray-500 mb-3">📞 {emp.phone}</div>
            <div className="flex gap-2">
              <button className="flex-1 text-xs py-1.5 bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100">View Profile</button>
              <button className="flex-1 text-xs py-1.5 bg-gray-50 text-gray-700 rounded-lg hover:bg-gray-100">Schedule</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function TreatmentsView() {
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Treatment Plans</h1>
        <button className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700">
          ➕ New Plan
        </button>
      </div>
      <div className="space-y-4">
        {[
          {
            patient: 'Peter Kamau',
            title: 'Full Mouth Rehabilitation',
            phases: 3,
            status: 'in_progress',
            progress: 35,
            cost: 180000,
            procedures: ['OPG X-ray ✓', 'Scaling & Polishing ✓', 'RCT Tooth 36 ✓', 'Crown Tooth 36 (pending)', 'Implant Site 46 (planned)', 'Denture (planned)'],
            dentist: 'Dr. Kipchoge',
            start: '2023-11-01',
          },
          {
            patient: 'James Ochieng',
            title: 'Restorative Treatment Plan',
            phases: 2,
            status: 'in_progress',
            progress: 60,
            cost: 45000,
            procedures: ['Exam & X-rays ✓', 'Scaling ✓', 'Composite Filling 36 ✓', 'Root Canal 46 (in progress)', 'Post & Core (planned)'],
            dentist: 'Dr. Auma',
            start: '2024-01-01',
          },
          {
            patient: 'Fatuma Hassan',
            title: 'Orthodontic Treatment',
            phases: 1,
            status: 'planned',
            progress: 0,
            cost: 120000,
            procedures: ['Cephalometric X-ray (planned)', 'Study Models (planned)', 'Braces Placement (planned)', 'Monthly Adjustments (planned)'],
            dentist: 'Dr. Rashid',
            start: '2024-02-01',
          },
        ].map((plan, i) => (
          <div key={i} className="bg-white rounded-xl border border-gray-200 p-5">
            <div className="flex items-start justify-between mb-4">
              <div>
                <div className="font-semibold text-gray-900">{plan.patient}</div>
                <div className="text-sm text-gray-500">{plan.title}</div>
                <div className="text-xs text-gray-400 mt-0.5">{plan.dentist} · Started {plan.start}</div>
              </div>
              <div className="text-right">
                <div className="text-lg font-bold text-gray-900">KES {plan.cost.toLocaleString()}</div>
                <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium',
                  plan.status === 'in_progress' ? 'bg-yellow-100 text-yellow-700' :
                  plan.status === 'planned' ? 'bg-blue-100 text-blue-700' : 'bg-green-100 text-green-700'
                )}>{plan.status.replace('_', ' ')}</span>
              </div>
            </div>
            <div className="mb-3">
              <div className="flex justify-between text-xs text-gray-500 mb-1">
                <span>Progress</span>
                <span>{plan.progress}%</span>
              </div>
              <div className="w-full bg-gray-100 rounded-full h-2">
                <div className="bg-blue-600 h-2 rounded-full transition-all" style={{ width: `${plan.progress}%` }} />
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {plan.procedures.map((p, j) => (
                <span key={j} className={cn(
                  'text-xs px-2 py-0.5 rounded-full',
                  p.includes('✓') ? 'bg-green-100 text-green-700' :
                  p.includes('in progress') ? 'bg-yellow-100 text-yellow-700' : 'bg-gray-100 text-gray-600'
                )}>{p}</span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function ReportsView() {
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-gray-900">Reports & Analytics</h1>
      <div className="grid grid-cols-2 gap-6">
        {[
          { title: '📊 Monthly Revenue Report', desc: 'Income, expenses, profit & loss by month', color: 'bg-blue-50 border-blue-200' },
          { title: '👥 Patient Statistics', desc: 'New patients, demographics, retention rate', color: 'bg-green-50 border-green-200' },
          { title: '📅 Appointment Analytics', desc: 'Attendance rate, no-shows, peak hours', color: 'bg-yellow-50 border-yellow-200' },
          { title: '🦷 Procedure Analysis', desc: 'Most common procedures, revenue per procedure', color: 'bg-purple-50 border-purple-200' },
          { title: '💊 Inventory Report', desc: 'Usage, wastage, reorder history', color: 'bg-orange-50 border-orange-200' },
          { title: '👨‍⚕️ Dentist Performance', desc: 'Revenue, appointments, patient satisfaction by dentist', color: 'bg-pink-50 border-pink-200' },
          { title: '💳 Outstanding Balances', desc: 'Debtors report, aging analysis', color: 'bg-red-50 border-red-200' },
          { title: '🤖 AI Usage Report', desc: 'AI diagnosis accuracy, cases analyzed', color: 'bg-indigo-50 border-indigo-200' },
        ].map((report, i) => (
          <button key={i} className={cn('p-5 rounded-xl border text-left hover:shadow-md transition-shadow', report.color)}>
            <div className="font-semibold text-gray-900 mb-1">{report.title}</div>
            <div className="text-sm text-gray-500">{report.desc}</div>
            <div className="text-xs text-blue-600 mt-3 font-medium">Generate Report →</div>
          </button>
        ))}
      </div>
    </div>
  )
}

function AIBrainView() {
  const [messages, setMessages] = useState<AIMessage[]>([
    {
      role: 'assistant',
      content: `Hello! I'm DentalAI, your clinical AI assistant. I can help you with:

• **Symptom Analysis & Differential Diagnosis** — describe patient symptoms for AI-powered differential diagnosis
• **X-Ray Interpretation** — describe radiographic findings for AI analysis
• **Treatment Planning** — get AI-assisted treatment sequencing
• **Drug Interactions** — check prescription safety
• **Clinical Note Writing** — dictate findings and I'll write the SOAP note
• **Patient Education** — generate post-treatment instructions

What would you like help with today?`,
      timestamp: new Date().toISOString(),
    }
  ])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  async function sendMessage() {
    if (!input.trim() || loading) return
    const userMsg: AIMessage = { role: 'user', content: input, timestamp: new Date().toISOString() }
    setMessages(prev => [...prev, userMsg])
    setInput('')
    setLoading(true)

    try {
      const history = messages.map(m => ({ role: m.role, content: m.content }))
      const res = await fetch('/api/ai/dental', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: input, session_type: 'chat', history }),
      })
      const data = await res.json()
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: data.response || 'Sorry, I could not process that request.',
        timestamp: new Date().toISOString(),
      }])
    } catch {
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: 'Connection error. Please check your API configuration in .env.local.',
        timestamp: new Date().toISOString(),
      }])
    } finally {
      setLoading(false)
    }
  }

  const quickPrompts = [
    'Patient has severe toothache in lower left molar, swollen face, fever. What are the differentials?',
    'OPG shows periapical lesion on tooth 46, bone loss in posterior. Interpret findings.',
    'Create treatment plan: patient has 3 cavities, needs RCT on 36, and missing 46.',
    'Check interactions: Amoxicillin 500mg + Metronidazole + Ibuprofen + patient on Warfarin',
    'Write SOAP note: patient came for scaling, found 4mm pockets in posterior, bleeding on probing',
  ]

  return (
    <div className="flex h-[calc(100vh-8rem)] gap-5">
      {/* Chat */}
      <div className="flex-1 bg-white rounded-xl border border-gray-200 flex flex-col">
        <div className="p-4 border-b border-gray-100 flex items-center gap-3">
          <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-blue-600 rounded-xl flex items-center justify-center text-xl">🤖</div>
          <div>
            <div className="font-semibold text-gray-900">DentalAI Brain</div>
            <div className="text-xs text-green-600 flex items-center gap-1">
              <div className="w-1.5 h-1.5 rounded-full bg-green-500" />
              Powered by Claude · Expert Dental Knowledge
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.map((msg, i) => (
            <div key={i} className={cn('flex', msg.role === 'user' ? 'justify-end' : 'justify-start')}>
              {msg.role === 'assistant' && (
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-500 to-blue-600 flex items-center justify-center text-sm mr-2 flex-shrink-0 mt-0.5">🤖</div>
              )}
              <div className={cn(
                'max-w-[80%] rounded-2xl px-4 py-3 text-sm',
                msg.role === 'user'
                  ? 'bg-blue-600 text-white rounded-tr-sm'
                  : 'bg-gray-100 text-gray-900 rounded-tl-sm'
              )}>
                <div className="whitespace-pre-wrap leading-relaxed">{msg.content}</div>
                <div className={cn('text-xs mt-1 opacity-60', msg.role === 'user' ? 'text-right' : '')}>
                  {new Date(msg.timestamp).toLocaleTimeString('en-KE', { hour: '2-digit', minute: '2-digit' })}
                </div>
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-500 to-blue-600 flex items-center justify-center text-sm">🤖</div>
              <div className="bg-gray-100 rounded-2xl rounded-tl-sm px-4 py-3">
                <div className="flex gap-1">
                  {[0,1,2].map(i => (
                    <div key={i} className="w-2 h-2 rounded-full bg-gray-400 animate-bounce" style={{ animationDelay: `${i * 0.1}s` }} />
                  ))}
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        <div className="p-4 border-t border-gray-100">
          <div className="flex gap-2">
            <input
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && !e.shiftKey && sendMessage()}
              placeholder="Ask about symptoms, diagnoses, treatment plans, drug interactions..."
              className="flex-1 border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
            <button
              onClick={sendMessage}
              disabled={loading || !input.trim()}
              className="px-5 py-2.5 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-xl text-sm font-medium hover:opacity-90 disabled:opacity-50 transition-opacity"
            >
              Send
            </button>
          </div>
        </div>
      </div>

      {/* Quick Prompts */}
      <div className="w-72 space-y-4">
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <h3 className="font-semibold text-gray-900 text-sm mb-3">⚡ Quick Prompts</h3>
          <div className="space-y-2">
            {quickPrompts.map((prompt, i) => (
              <button
                key={i}
                onClick={() => setInput(prompt)}
                className="w-full text-left text-xs p-3 rounded-lg bg-gray-50 hover:bg-blue-50 hover:text-blue-700 text-gray-600 transition-colors"
              >
                {prompt.length > 80 ? prompt.slice(0, 80) + '...' : prompt}
              </button>
            ))}
          </div>
        </div>
        <div className="bg-gradient-to-br from-purple-50 to-blue-50 rounded-xl border border-purple-200 p-4">
          <div className="text-sm font-semibold text-purple-900 mb-2">🤖 AI Capabilities</div>
          <ul className="text-xs text-purple-700 space-y-1.5">
            {['Differential Diagnosis', 'X-Ray Analysis (OPG, IOPA, CBCT)', 'Treatment Planning', 'Drug Interactions', 'SOAP Note Generation', 'Patient Instructions', 'ICD-10 Coding', 'Clinical Q&A'].map(c => (
              <li key={c} className="flex items-center gap-1.5">
                <div className="w-1 h-1 rounded-full bg-purple-500" />
                {c}
              </li>
            ))}
          </ul>
          <div className="mt-3 text-xs text-purple-500 italic">AI assists clinical decisions — always apply professional judgment.</div>
        </div>
      </div>
    </div>
  )
}

// ============================================================
// MAIN APP
// ============================================================
export default function DentalClinicApp() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard')

  const renderView = () => {
    switch (activeTab) {
      case 'dashboard': return <DashboardView />
      case 'patients': return <PatientsView />
      case 'appointments': return <AppointmentsView />
      case 'diagnoses': return <DentalChartView />
      case 'xrays': return <XraysView />
      case 'treatments': return <TreatmentsView />
      case 'billing': return <BillingView />
      case 'inventory': return <InventoryView />
      case 'employees': return <EmployeesView />
      case 'ai': return <AIBrainView />
      case 'reports': return <ReportsView />
      default: return <DashboardView />
    }
  }

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      <Sidebar active={activeTab} setActive={setActiveTab} />
      <main className="ml-64 flex-1 overflow-y-auto">
        <div className="p-8 max-w-7xl">
          {renderView()}
        </div>
      </main>
    </div>
  )
}
