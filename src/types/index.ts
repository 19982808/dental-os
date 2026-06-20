// ============================================================
// DENTAL CLINIC SYSTEM - TYPE DEFINITIONS
// ============================================================

export type Gender = 'male' | 'female' | 'other'
export type AppointmentStatus = 'scheduled' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled' | 'no_show'
export type PaymentStatus = 'pending' | 'partial' | 'paid' | 'refunded' | 'waived'
export type PaymentMethod = 'cash' | 'card' | 'mpesa' | 'insurance' | 'bank_transfer'
export type TreatmentStatus = 'planned' | 'in_progress' | 'completed' | 'cancelled' | 'on_hold'
export type EmployeeRole = 'dentist' | 'orthodontist' | 'oral_surgeon' | 'periodontist' | 'endodontist' | 'pedodontist' | 'prosthodontist' | 'dental_assistant' | 'receptionist' | 'accountant' | 'manager' | 'radiographer' | 'hygienist'
export type XrayType = 'iopa' | 'opg' | 'bitewing' | 'periapical' | 'cephalometric' | 'cbct'
export type StockStatus = 'in_stock' | 'low_stock' | 'out_of_stock' | 'discontinued'
export type InvoiceStatus = 'draft' | 'sent' | 'paid' | 'overdue' | 'cancelled'

export interface Patient {
  id: string
  patient_number: string
  first_name: string
  last_name: string
  date_of_birth?: string
  gender?: Gender
  phone?: string
  email?: string
  national_id?: string
  address?: string
  city?: string
  occupation?: string
  photo_url?: string
  blood_group?: string
  allergies?: string[]
  chronic_conditions?: string[]
  current_medications?: string[]
  insurance_provider?: string
  insurance_number?: string
  insurance_expiry?: string
  emergency_contact_name?: string
  emergency_contact_phone?: string
  emergency_contact_relation?: string
  referral_source?: string
  is_active: boolean
  notes?: string
  created_at: string
  updated_at: string
  // from view
  total_appointments?: number
  total_diagnoses?: number
  last_visit?: string
  total_billed?: number
  total_paid?: number
  outstanding_balance?: number
}

export interface Employee {
  id: string
  employee_number?: string
  first_name: string
  last_name: string
  role: EmployeeRole
  specialization?: string
  email?: string
  phone?: string
  photo_url?: string
  hire_date?: string
  salary?: number
  employment_type?: string
  is_active: boolean
  created_at: string
}

export interface Appointment {
  id: string
  appointment_number: string
  patient_id: string
  dentist_id: string
  assistant_id?: string
  scheduled_at: string
  duration_mins: number
  status: AppointmentStatus
  type: string
  chief_complaint?: string
  clinical_notes?: string
  vitals?: Record<string, unknown>
  procedures_done?: Record<string, unknown>
  created_at: string
  // joins
  patient?: Patient
  dentist?: Employee
}

export interface Diagnosis {
  id: string
  patient_id: string
  appointment_id?: string
  dentist_id?: string
  tooth_numbers?: number[]
  icd10_code?: string
  diagnosis_name: string
  description?: string
  severity?: string
  ai_suggested: boolean
  ai_confidence?: number
  ai_reasoning?: string
  confirmed: boolean
  diagnosed_at: string
}

export interface TreatmentPlan {
  id: string
  patient_id: string
  created_by?: string
  title: string
  description?: string
  status: TreatmentStatus
  priority: string
  estimated_cost?: number
  start_date?: string
  expected_completion?: string
  ai_generated: boolean
  notes?: string
  created_at: string
  items?: TreatmentPlanItem[]
}

export interface TreatmentPlanItem {
  id: string
  plan_id: string
  sequence_number?: number
  procedure_name: string
  tooth_numbers?: number[]
  quantity: number
  unit_cost?: number
  total_cost?: number
  status: TreatmentStatus
  scheduled_date?: string
  completed_date?: string
  notes?: string
}

export interface ProcedureCatalog {
  id: string
  code?: string
  name: string
  category?: string
  description?: string
  default_duration_mins: number
  base_price?: number
  is_active: boolean
}

export interface XrayImage {
  id: string
  patient_id: string
  appointment_id?: string
  taken_by?: string
  xray_type: XrayType
  tooth_numbers?: number[]
  image_url?: string
  thumbnail_url?: string
  taken_at: string
  clinical_findings?: string
  ai_findings?: string
  ai_confidence?: number
  ai_analyzed_at?: string
  radiologist_report?: string
  notes?: string
  created_at: string
}

export interface Invoice {
  id: string
  invoice_number: string
  patient_id: string
  appointment_id?: string
  issue_date: string
  due_date?: string
  status: InvoiceStatus
  subtotal: number
  discount_amount: number
  tax_amount: number
  total_amount: number
  amount_paid: number
  balance_due: number
  notes?: string
  created_at: string
  items?: InvoiceItem[]
  patient?: Patient
}

export interface InvoiceItem {
  id: string
  invoice_id: string
  procedure_id?: string
  description: string
  tooth_numbers?: number[]
  quantity: number
  unit_price: number
  discount: number
  total: number
}

export interface Payment {
  id: string
  invoice_id: string
  patient_id: string
  amount: number
  payment_method: PaymentMethod
  reference_number?: string
  payment_date: string
  notes?: string
}

export interface InventoryItem {
  id: string
  sku?: string
  name: string
  category_id?: string
  description?: string
  unit: string
  current_stock: number
  minimum_stock: number
  reorder_level: number
  unit_cost?: number
  selling_price?: number
  supplier_name?: string
  status: StockStatus
  is_active: boolean
  category_name?: string
}

export interface DentalChartEntry {
  id: string
  patient_id: string
  tooth_number: number
  condition?: string
  mobility_grade?: number
  furcation_grade?: number
  probing_depths?: Record<string, number>
  notes?: string
  recorded_at: string
}

export interface AISession {
  id: string
  patient_id?: string
  session_type: string
  input_data?: Record<string, unknown>
  ai_response?: Record<string, unknown>
  recommendations?: string[]
  diagnoses_suggested?: Record<string, unknown>
  treatment_suggested?: Record<string, unknown>
  confidence_score?: number
  was_helpful?: boolean
  created_at: string
}

export interface DashboardStats {
  today_appointments: number
  total_patients: number
  monthly_revenue: number
  pending_invoices: number
  low_stock_items: number
  active_treatment_plans: number
  appointments_this_week: number
  new_patients_this_month: number
}
