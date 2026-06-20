-- ============================================================
-- MIGRATION 002 — WhatsApp, M-Pesa, Notifications, Auth
-- Run this AFTER migration 001
-- ============================================================

-- ── Employee auth link (created when adding employee) ─────────
-- employees table already has auth_user_id UUID column from migration 001

-- ── WhatsApp messages log ─────────────────────────────────────
CREATE TABLE whatsapp_messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  direction VARCHAR(10) NOT NULL CHECK (direction IN ('inbound', 'outbound')),
  from_phone VARCHAR(20),
  to_phone VARCHAR(20),
  message_id VARCHAR(100),
  type VARCHAR(50),
  content TEXT,
  template_name VARCHAR(100),
  status VARCHAR(50) DEFAULT 'sent',
  error_message TEXT,
  patient_id UUID REFERENCES patients(id),
  appointment_id UUID REFERENCES appointments(id),
  received_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── Notification log ──────────────────────────────────────────
CREATE TABLE notification_log (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  channel VARCHAR(20) NOT NULL CHECK (channel IN ('whatsapp', 'sms', 'email', 'push')),
  type VARCHAR(100) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'sent',
  message_id VARCHAR(200),
  recipient_phone VARCHAR(20),
  recipient_email VARCHAR(200),
  patient_id UUID REFERENCES patients(id),
  appointment_id UUID REFERENCES appointments(id),
  invoice_id UUID REFERENCES invoices(id),
  metadata JSONB,
  error_message TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── M-Pesa transactions ───────────────────────────────────────
CREATE TABLE mpesa_transactions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  invoice_id UUID REFERENCES invoices(id),
  checkout_request_id VARCHAR(100) UNIQUE,
  merchant_request_id VARCHAR(100),
  amount DECIMAL(12,2) NOT NULL,
  phone VARCHAR(20) NOT NULL,
  status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'failed', 'cancelled')),
  mpesa_receipt VARCHAR(100),
  result_code VARCHAR(10),
  result_description TEXT,
  raw_callback JSONB,
  initiated_at TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

-- ── Appointment reminder settings ─────────────────────────────
CREATE TABLE reminder_settings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  reminder_type VARCHAR(50) NOT NULL,  -- '24h', '2h', '1week'
  channel VARCHAR(20) NOT NULL,         -- 'whatsapp', 'sms', 'both'
  enabled BOOLEAN DEFAULT true,
  message_template TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Seed default reminder settings
INSERT INTO reminder_settings (reminder_type, channel, enabled) VALUES
('24h',   'whatsapp', true),
('2h',    'sms',      true),
('1week', 'whatsapp', false),
('balance_due', 'whatsapp', true);

-- ── Staff user roles (links Supabase auth to employee) ────────
CREATE TABLE staff_roles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  auth_user_id UUID NOT NULL UNIQUE,
  employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  role VARCHAR(50) NOT NULL,
  permissions TEXT[] DEFAULT ARRAY[]::TEXT[],
  is_active BOOLEAN DEFAULT true,
  last_login TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Function to auto-create staff_role when employee auth_user_id is set
CREATE OR REPLACE FUNCTION create_staff_role_on_employee_update()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.auth_user_id IS NOT NULL AND OLD.auth_user_id IS NULL THEN
    INSERT INTO staff_roles (auth_user_id, employee_id, role)
    VALUES (NEW.auth_user_id, NEW.id, NEW.role::TEXT)
    ON CONFLICT (auth_user_id) DO UPDATE SET role = NEW.role::TEXT;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER employee_auth_link_trigger
  AFTER UPDATE ON employees
  FOR EACH ROW EXECUTE FUNCTION create_staff_role_on_employee_update();

-- ── Add CLINIC_PHONE to clinic_settings ───────────────────────
ALTER TABLE clinic_settings ADD COLUMN IF NOT EXISTS phone_whatsapp VARCHAR(20);
ALTER TABLE clinic_settings ADD COLUMN IF NOT EXISTS mpesa_shortcode VARCHAR(20);
ALTER TABLE clinic_settings ADD COLUMN IF NOT EXISTS mpesa_paybill VARCHAR(20);

-- ── Indexes ───────────────────────────────────────────────────
CREATE INDEX idx_whatsapp_phone ON whatsapp_messages(from_phone);
CREATE INDEX idx_whatsapp_direction ON whatsapp_messages(direction, created_at);
CREATE INDEX idx_notification_log_type ON notification_log(type, channel, created_at);
CREATE INDEX idx_mpesa_checkout ON mpesa_transactions(checkout_request_id);
CREATE INDEX idx_mpesa_invoice ON mpesa_transactions(invoice_id);
CREATE INDEX idx_staff_roles_auth ON staff_roles(auth_user_id);

-- ── RLS Policies ──────────────────────────────────────────────
ALTER TABLE whatsapp_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE mpesa_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff_roles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated staff can view notifications" ON notification_log FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Authenticated staff can view mpesa" ON mpesa_transactions FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Staff can view their own role" ON staff_roles FOR SELECT USING (auth.uid() = auth_user_id);

-- ── View: staff with auth info ────────────────────────────────
CREATE VIEW v_staff_with_roles AS
SELECT 
  e.*,
  sr.role AS system_role,
  sr.permissions,
  sr.is_active AS account_active,
  sr.last_login
FROM employees e
LEFT JOIN staff_roles sr ON e.auth_user_id = sr.auth_user_id;
