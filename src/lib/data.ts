'use client'
// ============================================================
// SUPABASE DATA HOOKS
// Real-time data fetching for all clinic modules
// ============================================================
import { useEffect, useState, useCallback } from 'react'
import { createClient } from './supabase'

const supabase = createClient()

// ── Generic hook factory ──────────────────────────────────────
function useQuery<T>(
  queryFn: () => Promise<{ data: T[] | null; error: { message: string } | null }>,
  deps: unknown[] = []
) {
  const [data, setData] = useState<T[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetch = useCallback(async () => {
    setLoading(true)
    const { data: result, error: err } = await queryFn()
    if (err) setError(err.message)
    else setData(result || [])
    setLoading(false)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  useEffect(() => { fetch() }, [fetch])

  return { data, loading, error, refetch: fetch }
}

// ── Patients ──────────────────────────────────────────────────
export function usePatients(search = '') {
  return useQuery(async () => {
    let q = supabase
      .from('v_patient_overview')
      .select('*')
      .eq('is_active', true)
      .order('created_at', { ascending: false })
      .limit(100)

    if (search.trim()) {
      q = q.or(`first_name.ilike.%${search}%,last_name.ilike.%${search}%,phone.ilike.%${search}%,patient_number.ilike.%${search}%`)
    }
    return q
  }, [search])
}

export function usePatient(id: string) {
  const [data, setData] = useState<Record<string, unknown> | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!id) return
    supabase.from('v_patient_overview').select('*').eq('id', id).single()
      .then(({ data: d }) => { setData(d); setLoading(false) })
  }, [id])

  return { data, loading }
}

// ── Appointments ──────────────────────────────────────────────
export function useAppointments(date?: string) {
  return useQuery(async () => {
    let q = supabase
      .from('v_daily_appointments')
      .select('*')
      .order('scheduled_at', { ascending: true })

    if (date) {
      const start = `${date}T00:00:00`
      const end = `${date}T23:59:59`
      q = q.gte('scheduled_at', start).lte('scheduled_at', end)
    } else {
      // Default: today
      const today = new Date().toISOString().split('T')[0]
      q = q.gte('scheduled_at', `${today}T00:00:00`).lte('scheduled_at', `${today}T23:59:59`)
    }
    return q
  }, [date])
}

export function useUpcomingAppointments() {
  return useQuery(async () => {
    const now = new Date().toISOString()
    return supabase
      .from('v_daily_appointments')
      .select('*')
      .gte('scheduled_at', now)
      .in('status', ['scheduled', 'confirmed'])
      .order('scheduled_at', { ascending: true })
      .limit(20)
  }, [])
}

// ── Dashboard Stats ───────────────────────────────────────────
export function useDashboardStats() {
  const [stats, setStats] = useState({
    today_appointments: 0,
    total_patients: 0,
    monthly_revenue: 0,
    pending_invoices: 0,
    low_stock_items: 0,
    active_treatment_plans: 0,
    new_patients_this_month: 0,
  })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      const today = new Date().toISOString().split('T')[0]
      const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString()

      const [aptsRes, patientsRes, revenueRes, invoicesRes, stockRes, plansRes, newPatientsRes] = await Promise.all([
        supabase.from('appointments')
          .select('id', { count: 'exact', head: true })
          .gte('scheduled_at', `${today}T00:00:00`)
          .lte('scheduled_at', `${today}T23:59:59`)
          .neq('status', 'cancelled'),
        supabase.from('patients').select('id', { count: 'exact', head: true }).eq('is_active', true),
        supabase.from('payments').select('amount').gte('payment_date', monthStart),
        supabase.from('invoices').select('id', { count: 'exact', head: true }).in('status', ['sent', 'overdue']),
        supabase.from('inventory_items').select('id', { count: 'exact', head: true }).in('status', ['low_stock', 'out_of_stock']),
        supabase.from('treatment_plans').select('id', { count: 'exact', head: true }).eq('status', 'in_progress'),
        supabase.from('patients').select('id', { count: 'exact', head: true }).gte('created_at', monthStart),
      ])

      const monthlyRevenue = (revenueRes.data || []).reduce((sum, p) => sum + (p.amount || 0), 0)

      setStats({
        today_appointments: aptsRes.count || 0,
        total_patients: patientsRes.count || 0,
        monthly_revenue: monthlyRevenue,
        pending_invoices: invoicesRes.count || 0,
        low_stock_items: stockRes.count || 0,
        active_treatment_plans: plansRes.count || 0,
        new_patients_this_month: newPatientsRes.count || 0,
      })
      setLoading(false)
    }
    load()
  }, [])

  return { stats, loading }
}

// ── Invoices ──────────────────────────────────────────────────
export function useInvoices(status?: string) {
  return useQuery(async () => {
    let q = supabase
      .from('invoices')
      .select(`*, patients(first_name, last_name, phone)`)
      .order('created_at', { ascending: false })
      .limit(50)

    if (status && status !== 'all') q = q.eq('status', status)
    return q
  }, [status])
}

// ── Inventory ─────────────────────────────────────────────────
export function useInventory(search = '', categoryId?: string) {
  return useQuery(async () => {
    let q = supabase
      .from('inventory_items')
      .select(`*, inventory_categories(name)`)
      .eq('is_active', true)
      .order('name', { ascending: true })

    if (search) q = q.ilike('name', `%${search}%`)
    if (categoryId) q = q.eq('category_id', categoryId)
    return q
  }, [search, categoryId])
}

export function useInventoryAlerts() {
  return useQuery(async () => {
    return supabase
      .from('v_inventory_alerts')
      .select('*')
      .order('status', { ascending: true })
  }, [])
}

// ── Employees ─────────────────────────────────────────────────
export function useEmployees(role?: string) {
  return useQuery(async () => {
    let q = supabase
      .from('employees')
      .select('*')
      .eq('is_active', true)
      .order('role', { ascending: true })

    if (role) q = q.eq('role', role)
    return q
  }, [role])
}

// ── Treatment Plans ───────────────────────────────────────────
export function useTreatmentPlans(patientId?: string) {
  return useQuery(async () => {
    let q = supabase
      .from('treatment_plans')
      .select(`*, treatment_plan_items(*), patients(first_name, last_name), employees(first_name, last_name)`)
      .order('created_at', { ascending: false })

    if (patientId) q = q.eq('patient_id', patientId)
    return q
  }, [patientId])
}

// ── X-Rays ────────────────────────────────────────────────────
export function useXrays(patientId?: string) {
  return useQuery(async () => {
    let q = supabase
      .from('xray_images')
      .select(`*, patients(first_name, last_name), employees(first_name, last_name)`)
      .order('taken_at', { ascending: false })
      .limit(50)

    if (patientId) q = q.eq('patient_id', patientId)
    return q
  }, [patientId])
}

// ── Diagnoses ─────────────────────────────────────────────────
export function useDiagnoses(patientId?: string) {
  return useQuery(async () => {
    let q = supabase
      .from('diagnoses')
      .select(`*, employees(first_name, last_name)`)
      .order('diagnosed_at', { ascending: false })

    if (patientId) q = q.eq('patient_id', patientId)
    return q
  }, [patientId])
}

// ── Revenue Chart ─────────────────────────────────────────────
export function useRevenueChart() {
  return useQuery(async () => {
    return supabase
      .from('v_revenue_summary')
      .select('*')
      .order('month', { ascending: false })
      .limit(12)
  }, [])
}

// ── Mutation helpers ──────────────────────────────────────────
export async function createPatient(data: Record<string, unknown>) {
  return supabase.from('patients').insert(data).select().single()
}

export async function updatePatient(id: string, data: Record<string, unknown>) {
  return supabase.from('patients').update(data).eq('id', id).select().single()
}

export async function createAppointment(data: Record<string, unknown>) {
  return supabase.from('appointments').insert(data).select().single()
}

export async function updateAppointmentStatus(id: string, status: string, extra?: Record<string, unknown>) {
  return supabase.from('appointments').update({ status, ...extra }).eq('id', id).select().single()
}

export async function createInvoice(invoice: Record<string, unknown>, items: Record<string, unknown>[]) {
  const { data: inv, error } = await supabase.from('invoices').insert(invoice).select().single()
  if (error || !inv) return { data: null, error }
  await supabase.from('invoice_items').insert(items.map(i => ({ ...i, invoice_id: inv.id })))
  return { data: inv, error: null }
}

export async function recordPayment(data: Record<string, unknown>) {
  const { data: payment, error } = await supabase.from('payments').insert(data).select().single()
  if (error) return { data: null, error }

  // Update invoice totals
  const { data: inv } = await supabase
    .from('payments').select('amount').eq('invoice_id', data.invoice_id)
  const totalPaid = (inv || []).reduce((s: number, p: { amount: number }) => s + p.amount, 0)

  await supabase.from('invoices').update({
    amount_paid: totalPaid,
    balance_due: supabase.rpc('greatest', { a: 0, b: 0 }), // recalculated by DB trigger
    status: totalPaid >= (data.total_amount as number || 0) ? 'paid' : 'partial',
  }).eq('id', data.invoice_id)

  return { data: payment, error: null }
}

export async function addInventoryTransaction(data: Record<string, unknown>) {
  return supabase.from('inventory_transactions').insert(data).select().single()
}
