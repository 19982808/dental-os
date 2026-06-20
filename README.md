# 🦷 DentalOS — AI-Powered Dental Clinic Management System

A complete dental clinic management system built with **Next.js 14**, **Supabase**, and **Claude AI**. Designed for deployment on **Vercel** with source on **GitHub**.

---

## ✨ Features

### 🏥 Clinical Management
- **Patient Records** — Complete patient profiles with medical history, allergies, insurance
- **Dental Chart** — Interactive FDI tooth chart with condition tracking
- **Diagnoses** — ICD-10 coded diagnosis tracking with AI assistance
- **Treatment Plans** — Multi-phase treatment planning with progress tracking
- **Appointments** — Scheduling, status management, clinical notes

### 🩻 Radiology
- **IOPA, OPG, Bitewing, CBCT** — Upload and manage all X-ray types
- **AI X-Ray Analysis** — Describe radiographic findings → AI interprets
- **Image Gallery** — Patient-linked radiograph history

### 🤖 AI Brain (Powered by Claude)
- **Symptom Analysis** — Differential diagnosis from patient symptoms
- **X-Ray Interpretation** — AI radiographic findings analysis
- **Treatment Planning** — AI-assisted treatment sequencing
- **Drug Interactions** — Prescription safety checking
- **SOAP Note Generation** — Clinical note writing
- **Patient Education** — Post-treatment instructions
- **Clinical Q&A** — Ask any dental clinical question

### 💳 Billing & Accounts
- **Invoicing** — Auto-numbered invoices with line items
- **Payments** — Cash, M-Pesa, card, insurance tracking
- **Revenue Reports** — Monthly P&L, outstanding balances
- **Expense Tracking** — Categorized clinic expenses

### 📦 Inventory
- **Stock Management** — Track all dental materials and medications
- **Low Stock Alerts** — Automatic alerts below minimum levels
- **Supplier Management** — Supplier contact and reorder tracking
- **Transaction History** — Full audit trail of stock movements

### 👨‍⚕️ HR & Employees
- **Staff Profiles** — Dentists, assistants, admin roles
- **Leave Management** — Leave requests with approval workflow
- **Payroll Records** — Salary, NSSF, NHIF, KRA PIN tracking
- **Performance Reports** — Revenue per dentist

### 📊 Reports
- Monthly revenue reports
- Patient statistics & demographics
- Appointment analytics
- Procedure analysis
- Inventory reports
- AI usage statistics

---

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- Supabase account (free tier works)
- Anthropic API key
- Vercel account
- GitHub account

### 1. Clone & Install

```bash
git clone https://github.com/YOUR_USERNAME/dental-clinic-ai
cd dental-clinic-ai
npm install
```

### 2. Set Up Supabase

1. Go to [supabase.com](https://supabase.com) → New Project
2. Go to **SQL Editor** → paste the contents of `supabase/migrations/001_complete_dental_schema.sql`
3. Click **Run** — this creates all tables, enums, views, triggers, and seed data
4. Go to **Settings → API** → copy your URL and anon key

### 3. Configure Environment

```bash
cp .env.example .env.local
```

Edit `.env.local`:
```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
ANTHROPIC_API_KEY=sk-ant-your-key-here
```

### 4. Run Locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

---

## 🌐 Deploy to Vercel

### Option A: Vercel Dashboard (Easiest)

1. Push your code to GitHub
2. Go to [vercel.com](https://vercel.com) → **New Project** → Import from GitHub
3. Add environment variables (same as `.env.local`)
4. Click **Deploy**

### Option B: GitHub Actions (Auto-deploy)

1. Install Vercel CLI: `npm i -g vercel`
2. Run `vercel` in project directory to link project
3. Get your Vercel token: [vercel.com/account/tokens](https://vercel.com/account/tokens)
4. Add GitHub Secrets:
   - `VERCEL_TOKEN` — your Vercel API token
   - `VERCEL_ORG_ID` — from `.vercel/project.json` after linking
   - `VERCEL_PROJECT_ID` — from `.vercel/project.json` after linking
5. Push to `main` — auto-deploys!

---

## 📁 Project Structure

```
dental-clinic/
├── src/
│   ├── app/
│   │   ├── page.tsx          # Main dashboard (all views)
│   │   ├── layout.tsx        # Root layout
│   │   ├── globals.css       # Global styles
│   │   └── api/
│   │       └── ai/dental/
│   │           └── route.ts  # Claude AI API endpoint
│   ├── lib/
│   │   ├── supabase.ts       # Supabase client
│   │   └── ai.ts             # AI Brain functions
│   └── types/
│       └── index.ts          # TypeScript types
├── supabase/
│   └── migrations/
│       └── 001_complete_dental_schema.sql  # Full DB schema
├── .github/
│   └── workflows/
│       └── deploy.yml        # CI/CD pipeline
├── .env.example              # Environment template
├── vercel.json               # Vercel config
└── README.md
```

---

## 🗄️ Database Schema

| Table | Description |
|-------|-------------|
| `patients` | Patient demographics, history, insurance |
| `employees` | Staff profiles, roles, HR data |
| `appointments` | Scheduling, clinical notes, vitals |
| `dental_chart` | Per-tooth condition records |
| `diagnoses` | ICD-10 diagnoses with AI flags |
| `treatment_plans` | Multi-phase treatment planning |
| `treatment_plan_items` | Individual procedures in plans |
| `procedures_catalog` | 30+ pre-seeded dental procedures |
| `xray_images` | Radiograph records + AI findings |
| `prescriptions` | Drug prescriptions |
| `invoices` | Billing with auto-numbering |
| `invoice_items` | Invoice line items |
| `payments` | Payment tracking (M-Pesa, cash, card) |
| `expenses` | Clinic expense tracking |
| `inventory_items` | Materials and supplies |
| `inventory_transactions` | Stock movement audit trail |
| `leave_requests` | HR leave management |
| `ai_sessions` | AI interaction history |
| `notifications` | System notifications |
| `audit_log` | Full audit trail |
| `clinic_settings` | Clinic configuration |

---

## 🤖 AI Integration

The AI Brain uses Claude (`claude-sonnet-4-6`) via the Anthropic API.

**Available AI Functions** (in `src/lib/ai.ts`):
- `analyzeDentalSymptoms()` — Differential diagnosis
- `analyzeXray()` — Radiograph interpretation
- `generateTreatmentPlan()` — AI treatment planning
- `checkDrugInteractions()` — Prescription safety
- `generateClinicalNote()` — SOAP note writing
- `chatWithDentalAI()` — General clinical Q&A

---

## 🔐 Security

- Row Level Security (RLS) enabled on all sensitive tables
- Service role key only used server-side
- All AI calls go through Next.js API routes (API key never exposed to client)
- Patient data access requires authentication

---

## 📱 Extending

To connect real Supabase data, replace mock data in `page.tsx` with:

```typescript
import { createClient } from '@/lib/supabase'

const supabase = createClient()
const { data: patients } = await supabase
  .from('v_patient_overview')
  .select('*')
  .order('created_at', { ascending: false })
```

---

## 🇰🇪 Built for Kenya

- Currency: KES (Kenya Shillings)
- Payment methods include M-Pesa
- HR includes KRA PIN, NSSF, NHIF fields
- Africa's Talking SMS integration ready

---

## License

MIT — Free to use and modify for your clinic.
