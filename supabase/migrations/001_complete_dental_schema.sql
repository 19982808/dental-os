-- ============================================================
-- DENTAL CLINIC COMPLETE DATABASE SCHEMA
-- ============================================================

-- Enable extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- ENUMS
-- ============================================================
CREATE TYPE gender_type AS ENUM ('male', 'female', 'other');
CREATE TYPE appointment_status AS ENUM ('scheduled', 'confirmed', 'in_progress', 'completed', 'cancelled', 'no_show');
CREATE TYPE payment_status AS ENUM ('pending', 'partial', 'paid', 'refunded', 'waived');
CREATE TYPE payment_method AS ENUM ('cash', 'card', 'mpesa', 'insurance', 'bank_transfer');
CREATE TYPE tooth_surface AS ENUM ('mesial', 'distal', 'buccal', 'lingual', 'occlusal', 'incisal', 'labial');
CREATE TYPE xray_type AS ENUM ('iopa', 'opg', 'bitewing', 'periapical', 'cephalometric', 'cbct');
CREATE TYPE treatment_status AS ENUM ('planned', 'in_progress', 'completed', 'cancelled', 'on_hold');
CREATE TYPE employee_role AS ENUM ('dentist', 'orthodontist', 'oral_surgeon', 'periodontist', 'endodontist', 'pedodontist', 'prosthodontist', 'dental_assistant', 'receptionist', 'accountant', 'manager', 'radiographer', 'hygienist');
CREATE TYPE leave_status AS ENUM ('pending', 'approved', 'rejected');
CREATE TYPE stock_status AS ENUM ('in_stock', 'low_stock', 'out_of_stock', 'discontinued');
CREATE TYPE invoice_status AS ENUM ('draft', 'sent', 'paid', 'overdue', 'cancelled');

-- ============================================================
-- CLINIC SETTINGS
-- ============================================================
CREATE TABLE clinic_settings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  clinic_name VARCHAR(200) NOT NULL DEFAULT 'Dental Clinic',
  address TEXT,
  phone VARCHAR(20),
  email VARCHAR(100),
  logo_url TEXT,
  currency VARCHAR(10) DEFAULT 'KES',
  working_hours JSONB DEFAULT '{"mon":{"open":"08:00","close":"18:00"},"tue":{"open":"08:00","close":"18:00"},"wed":{"open":"08:00","close":"18:00"},"thu":{"open":"08:00","close":"18:00"},"fri":{"open":"08:00","close":"18:00"},"sat":{"open":"08:00","close":"14:00"},"sun":null}',
  tax_rate DECIMAL(5,2) DEFAULT 16.00,
  appointment_duration_mins INT DEFAULT 30,
  sms_notifications BOOLEAN DEFAULT true,
  email_notifications BOOLEAN DEFAULT true,
  ai_diagnostics_enabled BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO clinic_settings (clinic_name) VALUES ('My Dental Clinic');

-- ============================================================
-- EMPLOYEES
-- ============================================================
CREATE TABLE employees (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  auth_user_id UUID UNIQUE,
  employee_number VARCHAR(20) UNIQUE,
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  role employee_role NOT NULL,
  specialization VARCHAR(200),
  email VARCHAR(200) UNIQUE,
  phone VARCHAR(20),
  national_id VARCHAR(30),
  date_of_birth DATE,
  gender gender_type,
  photo_url TEXT,
  hire_date DATE DEFAULT CURRENT_DATE,
  salary DECIMAL(12,2),
  employment_type VARCHAR(50) DEFAULT 'full_time',
  kra_pin VARCHAR(20),
  nssf_number VARCHAR(20),
  nhif_number VARCHAR(20),
  bank_name VARCHAR(100),
  bank_account VARCHAR(30),
  emergency_contact_name VARCHAR(200),
  emergency_contact_phone VARCHAR(20),
  is_active BOOLEAN DEFAULT true,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- PATIENTS
-- ============================================================
CREATE TABLE patients (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  patient_number VARCHAR(20) UNIQUE,
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  date_of_birth DATE,
  gender gender_type,
  phone VARCHAR(20),
  email VARCHAR(200),
  national_id VARCHAR(30),
  address TEXT,
  city VARCHAR(100),
  occupation VARCHAR(100),
  photo_url TEXT,
  blood_group VARCHAR(5),
  allergies TEXT[],
  chronic_conditions TEXT[],
  current_medications TEXT[],
  insurance_provider VARCHAR(200),
  insurance_number VARCHAR(100),
  insurance_expiry DATE,
  emergency_contact_name VARCHAR(200),
  emergency_contact_phone VARCHAR(20),
  emergency_contact_relation VARCHAR(100),
  referral_source VARCHAR(200),
  referred_by UUID REFERENCES patients(id),
  is_active BOOLEAN DEFAULT true,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Auto-generate patient number
CREATE SEQUENCE patient_number_seq START 1000;
CREATE OR REPLACE FUNCTION generate_patient_number()
RETURNS TRIGGER AS $$
BEGIN
  NEW.patient_number := 'PT-' || LPAD(nextval('patient_number_seq')::TEXT, 5, '0');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_patient_number
  BEFORE INSERT ON patients
  FOR EACH ROW
  WHEN (NEW.patient_number IS NULL)
  EXECUTE FUNCTION generate_patient_number();

-- ============================================================
-- DENTAL CHART (Teeth)
-- ============================================================
CREATE TABLE dental_chart (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  tooth_number INT NOT NULL CHECK (tooth_number BETWEEN 11 AND 85),
  notation_system VARCHAR(20) DEFAULT 'FDI',
  condition VARCHAR(100),
  mobility_grade INT CHECK (mobility_grade BETWEEN 0 AND 3),
  furcation_grade INT CHECK (furcation_grade BETWEEN 0 AND 3),
  probing_depths JSONB,
  notes TEXT,
  recorded_by UUID REFERENCES employees(id),
  recorded_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(patient_id, tooth_number)
);

-- ============================================================
-- DIAGNOSES
-- ============================================================
CREATE TABLE diagnoses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  appointment_id UUID,
  dentist_id UUID REFERENCES employees(id),
  tooth_numbers INT[],
  icd10_code VARCHAR(20),
  diagnosis_name VARCHAR(300) NOT NULL,
  description TEXT,
  severity VARCHAR(50),
  ai_suggested BOOLEAN DEFAULT false,
  ai_confidence DECIMAL(5,2),
  ai_reasoning TEXT,
  confirmed BOOLEAN DEFAULT true,
  diagnosed_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- TREATMENT PLANS
-- ============================================================
CREATE TABLE treatment_plans (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  created_by UUID REFERENCES employees(id),
  title VARCHAR(300) NOT NULL,
  description TEXT,
  status treatment_status DEFAULT 'planned',
  priority VARCHAR(20) DEFAULT 'normal',
  estimated_cost DECIMAL(12,2),
  start_date DATE,
  expected_completion DATE,
  ai_generated BOOLEAN DEFAULT false,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE treatment_plan_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  plan_id UUID NOT NULL REFERENCES treatment_plans(id) ON DELETE CASCADE,
  sequence_number INT,
  procedure_id UUID,
  procedure_name VARCHAR(300) NOT NULL,
  tooth_numbers INT[],
  surfaces tooth_surface[],
  quantity INT DEFAULT 1,
  unit_cost DECIMAL(12,2),
  total_cost DECIMAL(12,2),
  status treatment_status DEFAULT 'planned',
  dentist_id UUID REFERENCES employees(id),
  scheduled_date DATE,
  completed_date DATE,
  notes TEXT
);

-- ============================================================
-- PROCEDURES / TREATMENTS
-- ============================================================
CREATE TABLE procedures_catalog (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code VARCHAR(50) UNIQUE,
  name VARCHAR(300) NOT NULL,
  category VARCHAR(100),
  description TEXT,
  default_duration_mins INT DEFAULT 30,
  base_price DECIMAL(12,2),
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Seed common dental procedures
INSERT INTO procedures_catalog (code, name, category, base_price, default_duration_mins) VALUES
('EXAM-001', 'Comprehensive Oral Examination', 'Examination', 1500, 30),
('EXAM-002', 'Periodic Oral Examination', 'Examination', 800, 20),
('XRAY-001', 'IOPA X-Ray (per film)', 'Radiology', 600, 10),
('XRAY-002', 'OPG X-Ray', 'Radiology', 2500, 15),
('XRAY-003', 'Bitewing X-Ray', 'Radiology', 1000, 10),
('XRAY-004', 'CBCT Scan', 'Radiology', 15000, 30),
('CLEAN-001', 'Dental Cleaning / Prophylaxis', 'Preventive', 2000, 45),
('CLEAN-002', 'Deep Cleaning (Scaling & Root Planing) - per quad', 'Preventive', 3500, 60),
('FILL-001', 'Composite Filling (Small)', 'Restorative', 3000, 30),
('FILL-002', 'Composite Filling (Medium)', 'Restorative', 4500, 45),
('FILL-003', 'Composite Filling (Large)', 'Restorative', 6000, 60),
('FILL-004', 'Amalgam Filling', 'Restorative', 2500, 30),
('ENDO-001', 'Root Canal Treatment - Anterior', 'Endodontics', 12000, 90),
('ENDO-002', 'Root Canal Treatment - Premolar', 'Endodontics', 15000, 90),
('ENDO-003', 'Root Canal Treatment - Molar', 'Endodontics', 18000, 120),
('EXTR-001', 'Simple Extraction', 'Oral Surgery', 3000, 20),
('EXTR-002', 'Surgical Extraction', 'Oral Surgery', 8000, 45),
('EXTR-003', 'Impacted Wisdom Tooth Extraction', 'Oral Surgery', 15000, 60),
('PROST-001', 'Porcelain Fused to Metal Crown', 'Prosthodontics', 18000, 60),
('PROST-002', 'Zirconia Crown', 'Prosthodontics', 28000, 60),
('PROST-003', 'Complete Denture (per arch)', 'Prosthodontics', 35000, 90),
('PROST-004', 'Partial Denture', 'Prosthodontics', 25000, 60),
('PROST-005', 'Dental Implant (abutment + crown)', 'Implantology', 85000, 120),
('ORTHO-001', 'Metal Braces (full arch)', 'Orthodontics', 80000, 60),
('ORTHO-002', 'Ceramic Braces (full arch)', 'Orthodontics', 120000, 60),
('ORTHO-003', 'Invisalign (full)', 'Orthodontics', 200000, 60),
('PERIO-001', 'Gingivectomy (per quad)', 'Periodontics', 8000, 60),
('COSM-001', 'Teeth Whitening (in-office)', 'Cosmetic', 15000, 90),
('COSM-002', 'Dental Veneers (per tooth)', 'Cosmetic', 20000, 60),
('PEDO-001', 'Pulpotomy', 'Pedodontics', 5000, 45),
('PEDO-002', 'Space Maintainer', 'Pedodontics', 8000, 30),
('FLUOR-001', 'Fluoride Treatment', 'Preventive', 1000, 20),
('SEAL-001', 'Pit and Fissure Sealants (per tooth)', 'Preventive', 1500, 15);

-- ============================================================
-- APPOINTMENTS
-- ============================================================
CREATE TABLE appointments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  appointment_number VARCHAR(20) UNIQUE,
  patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  dentist_id UUID NOT NULL REFERENCES employees(id),
  assistant_id UUID REFERENCES employees(id),
  treatment_plan_id UUID REFERENCES treatment_plans(id),
  scheduled_at TIMESTAMPTZ NOT NULL,
  duration_mins INT DEFAULT 30,
  status appointment_status DEFAULT 'scheduled',
  type VARCHAR(100) DEFAULT 'General Consultation',
  chief_complaint TEXT,
  clinical_notes TEXT,
  vitals JSONB,
  procedures_done JSONB,
  next_appointment_notes TEXT,
  cancellation_reason TEXT,
  confirmed_at TIMESTAMPTZ,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_by UUID REFERENCES employees(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE SEQUENCE appointment_number_seq START 10000;
CREATE OR REPLACE FUNCTION generate_appointment_number()
RETURNS TRIGGER AS $$
BEGIN
  NEW.appointment_number := 'APT-' || LPAD(nextval('appointment_number_seq')::TEXT, 5, '0');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_appointment_number
  BEFORE INSERT ON appointments
  FOR EACH ROW
  WHEN (NEW.appointment_number IS NULL)
  EXECUTE FUNCTION generate_appointment_number();

-- ============================================================
-- X-RAYS & IMAGING
-- ============================================================
CREATE TABLE xray_images (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  appointment_id UUID REFERENCES appointments(id),
  taken_by UUID REFERENCES employees(id),
  xray_type xray_type NOT NULL,
  tooth_numbers INT[],
  image_url TEXT,
  thumbnail_url TEXT,
  file_size_kb INT,
  taken_at TIMESTAMPTZ DEFAULT NOW(),
  clinical_findings TEXT,
  ai_findings TEXT,
  ai_confidence DECIMAL(5,2),
  ai_analyzed_at TIMESTAMPTZ,
  radiologist_report TEXT,
  is_archived BOOLEAN DEFAULT false,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- PRESCRIPTIONS
-- ============================================================
CREATE TABLE prescriptions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  appointment_id UUID REFERENCES appointments(id),
  prescribed_by UUID REFERENCES employees(id),
  prescription_date DATE DEFAULT CURRENT_DATE,
  items JSONB NOT NULL DEFAULT '[]',
  notes TEXT,
  is_dispensed BOOLEAN DEFAULT false,
  dispensed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- INVOICES & PAYMENTS
-- ============================================================
CREATE TABLE invoices (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  invoice_number VARCHAR(30) UNIQUE,
  patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  appointment_id UUID REFERENCES appointments(id),
  treatment_plan_id UUID REFERENCES treatment_plans(id),
  issued_by UUID REFERENCES employees(id),
  issue_date DATE DEFAULT CURRENT_DATE,
  due_date DATE,
  status invoice_status DEFAULT 'draft',
  subtotal DECIMAL(12,2) DEFAULT 0,
  discount_amount DECIMAL(12,2) DEFAULT 0,
  discount_percent DECIMAL(5,2) DEFAULT 0,
  tax_amount DECIMAL(12,2) DEFAULT 0,
  total_amount DECIMAL(12,2) DEFAULT 0,
  amount_paid DECIMAL(12,2) DEFAULT 0,
  balance_due DECIMAL(12,2) DEFAULT 0,
  insurance_claim_amount DECIMAL(12,2) DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE invoice_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  procedure_id UUID REFERENCES procedures_catalog(id),
  description VARCHAR(300) NOT NULL,
  tooth_numbers INT[],
  quantity INT DEFAULT 1,
  unit_price DECIMAL(12,2),
  discount DECIMAL(12,2) DEFAULT 0,
  total DECIMAL(12,2)
);

CREATE SEQUENCE invoice_number_seq START 100000;
CREATE OR REPLACE FUNCTION generate_invoice_number()
RETURNS TRIGGER AS $$
BEGIN
  NEW.invoice_number := 'INV-' || TO_CHAR(NOW(), 'YYYY') || '-' || LPAD(nextval('invoice_number_seq')::TEXT, 6, '0');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_invoice_number
  BEFORE INSERT ON invoices
  FOR EACH ROW
  WHEN (NEW.invoice_number IS NULL)
  EXECUTE FUNCTION generate_invoice_number();

CREATE TABLE payments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  patient_id UUID NOT NULL REFERENCES patients(id),
  received_by UUID REFERENCES employees(id),
  amount DECIMAL(12,2) NOT NULL,
  payment_method payment_method NOT NULL,
  reference_number VARCHAR(100),
  payment_date TIMESTAMPTZ DEFAULT NOW(),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- EXPENSES
-- ============================================================
CREATE TABLE expense_categories (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(100) NOT NULL,
  description TEXT,
  is_active BOOLEAN DEFAULT true
);

INSERT INTO expense_categories (name) VALUES
('Rent'), ('Utilities'), ('Staff Salaries'), ('Medical Supplies'), 
('Dental Materials'), ('Equipment Maintenance'), ('Marketing'), 
('Professional Development'), ('Insurance'), ('IT & Software'), ('Miscellaneous');

CREATE TABLE expenses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  category_id UUID REFERENCES expense_categories(id),
  description VARCHAR(300) NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  payment_method payment_method,
  paid_by UUID REFERENCES employees(id),
  expense_date DATE DEFAULT CURRENT_DATE,
  vendor VARCHAR(200),
  receipt_url TEXT,
  is_recurring BOOLEAN DEFAULT false,
  recurrence_interval VARCHAR(50),
  approved_by UUID REFERENCES employees(id),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- INVENTORY / MATERIALS
-- ============================================================
CREATE TABLE inventory_categories (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(100) NOT NULL,
  description TEXT
);

INSERT INTO inventory_categories (name) VALUES
('Restorative Materials'), ('Endodontic Supplies'), ('Impression Materials'),
('Surgical Supplies'), ('Anesthetics'), ('Sterilization'), 
('Protective Equipment'), ('X-Ray Supplies'), ('Orthodontic Supplies'),
('Instruments'), ('Consumables'), ('Medications');

CREATE TABLE inventory_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  sku VARCHAR(50) UNIQUE,
  name VARCHAR(200) NOT NULL,
  category_id UUID REFERENCES inventory_categories(id),
  description TEXT,
  unit VARCHAR(50) DEFAULT 'piece',
  current_stock DECIMAL(10,2) DEFAULT 0,
  minimum_stock DECIMAL(10,2) DEFAULT 0,
  reorder_level DECIMAL(10,2) DEFAULT 0,
  reorder_quantity DECIMAL(10,2) DEFAULT 0,
  unit_cost DECIMAL(12,2),
  selling_price DECIMAL(12,2),
  supplier_name VARCHAR(200),
  supplier_contact VARCHAR(200),
  location VARCHAR(100),
  expiry_tracking BOOLEAN DEFAULT false,
  status stock_status DEFAULT 'in_stock',
  last_restocked_at TIMESTAMPTZ,
  image_url TEXT,
  notes TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE inventory_transactions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  item_id UUID NOT NULL REFERENCES inventory_items(id),
  transaction_type VARCHAR(50) NOT NULL CHECK (transaction_type IN ('purchase', 'usage', 'adjustment', 'return', 'expired', 'transfer')),
  quantity DECIMAL(10,2) NOT NULL,
  unit_cost DECIMAL(12,2),
  total_cost DECIMAL(12,2),
  reference_id UUID,
  reference_type VARCHAR(50),
  batch_number VARCHAR(100),
  expiry_date DATE,
  performed_by UUID REFERENCES employees(id),
  notes TEXT,
  transaction_date TIMESTAMPTZ DEFAULT NOW()
);

-- Auto-update stock on transaction
CREATE OR REPLACE FUNCTION update_inventory_stock()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.transaction_type IN ('purchase', 'return') THEN
    UPDATE inventory_items SET current_stock = current_stock + NEW.quantity,
      last_restocked_at = NOW() WHERE id = NEW.item_id;
  ELSIF NEW.transaction_type IN ('usage', 'expired') THEN
    UPDATE inventory_items SET current_stock = GREATEST(0, current_stock - NEW.quantity) WHERE id = NEW.item_id;
  ELSIF NEW.transaction_type = 'adjustment' THEN
    UPDATE inventory_items SET current_stock = NEW.quantity WHERE id = NEW.item_id;
  END IF;
  
  -- Update stock status
  UPDATE inventory_items SET status = 
    CASE WHEN current_stock = 0 THEN 'out_of_stock'
         WHEN current_stock <= minimum_stock THEN 'low_stock'
         ELSE 'in_stock' END
  WHERE id = NEW.item_id;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER inventory_stock_trigger
  AFTER INSERT ON inventory_transactions
  FOR EACH ROW EXECUTE FUNCTION update_inventory_stock();

-- ============================================================
-- LEAVE MANAGEMENT
-- ============================================================
CREATE TABLE leave_requests (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  leave_type VARCHAR(50) NOT NULL CHECK (leave_type IN ('annual', 'sick', 'maternity', 'paternity', 'emergency', 'unpaid', 'study')),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  days_requested INT,
  reason TEXT,
  status leave_status DEFAULT 'pending',
  reviewed_by UUID REFERENCES employees(id),
  review_notes TEXT,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- AI DIAGNOSTIC SESSIONS
-- ============================================================
CREATE TABLE ai_sessions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  patient_id UUID REFERENCES patients(id),
  appointment_id UUID REFERENCES appointments(id),
  initiated_by UUID REFERENCES employees(id),
  session_type VARCHAR(100) NOT NULL,
  input_data JSONB,
  ai_response JSONB,
  recommendations TEXT[],
  diagnoses_suggested JSONB,
  treatment_suggested JSONB,
  confidence_score DECIMAL(5,2),
  was_helpful BOOLEAN,
  dentist_feedback TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- NOTIFICATIONS
-- ============================================================
CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  recipient_id UUID REFERENCES employees(id),
  patient_id UUID REFERENCES patients(id),
  type VARCHAR(100),
  title VARCHAR(300),
  message TEXT,
  is_read BOOLEAN DEFAULT false,
  action_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- AUDIT LOG
-- ============================================================
CREATE TABLE audit_log (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  table_name VARCHAR(100),
  record_id UUID,
  action VARCHAR(20),
  old_values JSONB,
  new_values JSONB,
  performed_by UUID REFERENCES employees(id),
  ip_address INET,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- VIEWS
-- ============================================================

-- Daily appointment summary
CREATE VIEW v_daily_appointments AS
SELECT 
  a.id, a.appointment_number, a.scheduled_at, a.status, a.type,
  a.duration_mins, a.chief_complaint,
  p.first_name || ' ' || p.last_name AS patient_name,
  p.phone AS patient_phone,
  p.patient_number,
  e.first_name || ' ' || e.last_name AS dentist_name,
  e.role AS dentist_role
FROM appointments a
JOIN patients p ON a.patient_id = p.id
JOIN employees e ON a.dentist_id = e.id;

-- Revenue summary
CREATE VIEW v_revenue_summary AS
SELECT 
  DATE_TRUNC('month', i.issue_date) AS month,
  COUNT(*) AS invoice_count,
  SUM(i.total_amount) AS total_invoiced,
  SUM(i.amount_paid) AS total_collected,
  SUM(i.balance_due) AS total_outstanding
FROM invoices i
WHERE i.status != 'cancelled'
GROUP BY DATE_TRUNC('month', i.issue_date)
ORDER BY month DESC;

-- Patient overview
CREATE VIEW v_patient_overview AS
SELECT 
  p.*,
  COUNT(DISTINCT a.id) AS total_appointments,
  COUNT(DISTINCT d.id) AS total_diagnoses,
  MAX(a.scheduled_at) AS last_visit,
  SUM(i.total_amount) AS total_billed,
  SUM(i.amount_paid) AS total_paid,
  SUM(i.balance_due) AS outstanding_balance
FROM patients p
LEFT JOIN appointments a ON p.id = a.patient_id
LEFT JOIN diagnoses d ON p.id = d.patient_id
LEFT JOIN invoices i ON p.id = i.patient_id AND i.status != 'cancelled'
GROUP BY p.id;

-- Inventory alerts
CREATE VIEW v_inventory_alerts AS
SELECT i.*, ic.name AS category_name
FROM inventory_items i
LEFT JOIN inventory_categories ic ON i.category_id = ic.id
WHERE i.status IN ('low_stock', 'out_of_stock') AND i.is_active = true;

-- ============================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================
ALTER TABLE patients ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE diagnoses ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE employees ENABLE ROW LEVEL SECURITY;

-- Policies (adjust based on your auth setup)
-- All authenticated users can read patients
CREATE POLICY "Authenticated users can view patients" ON patients FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Authenticated users can insert patients" ON patients FOR INSERT WITH CHECK (auth.role() = 'authenticated');
CREATE POLICY "Authenticated users can update patients" ON patients FOR UPDATE USING (auth.role() = 'authenticated');

-- Same for other key tables
CREATE POLICY "Authenticated users can view appointments" ON appointments FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Authenticated users can manage diagnoses" ON diagnoses FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Authenticated users can manage invoices" ON invoices FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Authenticated users can manage payments" ON payments FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Authenticated users can view employees" ON employees FOR SELECT USING (auth.role() = 'authenticated');

-- ============================================================
-- INDEXES
-- ============================================================
CREATE INDEX idx_patients_phone ON patients(phone);
CREATE INDEX idx_patients_name ON patients(last_name, first_name);
CREATE INDEX idx_appointments_date ON appointments(scheduled_at);
CREATE INDEX idx_appointments_patient ON appointments(patient_id);
CREATE INDEX idx_appointments_dentist ON appointments(dentist_id);
CREATE INDEX idx_invoices_patient ON invoices(patient_id);
CREATE INDEX idx_invoices_date ON invoices(issue_date);
CREATE INDEX idx_xray_patient ON xray_images(patient_id);
CREATE INDEX idx_inventory_status ON inventory_items(status);
CREATE INDEX idx_ai_sessions_patient ON ai_sessions(patient_id);
