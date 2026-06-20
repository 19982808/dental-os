// ============================================================
// DENTAL AI BRAIN - Powered by Claude API
// ============================================================

export interface AISymptomInput {
  symptoms: string[]
  tooth_numbers?: number[]
  pain_level?: number
  pain_type?: string
  duration?: string
  aggravating_factors?: string[]
  relieving_factors?: string[]
  medical_history?: string[]
  medications?: string[]
  patient_age?: number
  xray_findings?: string
}

export interface AIXrayInput {
  xray_type: string
  description: string
  tooth_numbers?: number[]
  patient_age?: number
  clinical_symptoms?: string
}

export interface AIDiagnosisResult {
  diagnoses: Array<{
    name: string
    icd10_code?: string
    confidence: number
    severity: 'mild' | 'moderate' | 'severe'
    reasoning: string
  }>
  treatment_recommendations: Array<{
    procedure: string
    priority: 'urgent' | 'soon' | 'elective'
    tooth_numbers?: number[]
    notes: string
  }>
  red_flags: string[]
  follow_up_recommendations: string[]
  patient_instructions: string[]
}

export interface AIDrugInteraction {
  safe: boolean
  interactions: Array<{
    drug1: string
    drug2: string
    severity: string
    description: string
  }>
  recommendations: string[]
}

const DENTAL_SYSTEM_PROMPT = `You are DentalAI, an expert dental diagnostic assistant integrated into a dental clinic management system. You assist dentists with:

1. Differential diagnosis based on symptoms
2. X-ray / radiograph interpretation (IOPA, OPG, Bitewing, CBCT)
3. Treatment planning and sequencing
4. Drug interaction checking
5. Patient education content
6. Clinical note generation

Rules:
- Always provide evidence-based recommendations
- Include ICD-10 codes when possible
- Clearly state confidence levels
- Flag emergencies/red flags prominently
- Remind that AI assists but does not replace clinical judgment
- Be concise but thorough
- Respond in JSON format when asked for structured data`

export async function runDentalAI(
  sessionType: string,
  userMessage: string,
  context?: Record<string, unknown>
): Promise<string> {
  const contextStr = context ? `\n\nContext: ${JSON.stringify(context, null, 2)}` : ''
  
  const response = await fetch('/api/ai/dental', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      session_type: sessionType,
      message: userMessage + contextStr,
    }),
  })

  if (!response.ok) throw new Error('AI request failed')
  const data = await response.json()
  return data.response
}

export async function analyzeDentalSymptoms(
  input: AISymptomInput
): Promise<AIDiagnosisResult> {
  const prompt = `Analyze these dental symptoms and provide differential diagnoses with treatment recommendations.

Patient Data:
- Age: ${input.patient_age || 'Unknown'}
- Symptoms: ${input.symptoms.join(', ')}
- Affected Teeth (FDI): ${input.tooth_numbers?.join(', ') || 'Not specified'}
- Pain Level: ${input.pain_level || 'N/A'}/10
- Pain Type: ${input.pain_type || 'N/A'}
- Duration: ${input.duration || 'N/A'}
- Aggravating Factors: ${input.aggravating_factors?.join(', ') || 'None'}
- Relieving Factors: ${input.relieving_factors?.join(', ') || 'None'}
- Medical History: ${input.medical_history?.join(', ') || 'None'}
- Current Medications: ${input.medications?.join(', ') || 'None'}
- X-ray Findings: ${input.xray_findings || 'Not available'}

Respond ONLY with valid JSON matching this structure exactly:
{
  "diagnoses": [
    {
      "name": "string",
      "icd10_code": "string",
      "confidence": 0-100,
      "severity": "mild|moderate|severe",
      "reasoning": "string"
    }
  ],
  "treatment_recommendations": [
    {
      "procedure": "string",
      "priority": "urgent|soon|elective",
      "tooth_numbers": [],
      "notes": "string"
    }
  ],
  "red_flags": ["string"],
  "follow_up_recommendations": ["string"],
  "patient_instructions": ["string"]
}`

  const result = await runDentalAI('symptom_analysis', prompt)
  try {
    const clean = result.replace(/```json|```/g, '').trim()
    return JSON.parse(clean)
  } catch {
    return { diagnoses: [], treatment_recommendations: [], red_flags: [], follow_up_recommendations: [], patient_instructions: [] }
  }
}

export async function analyzeXray(input: AIXrayInput): Promise<{
  findings: string[]
  impressions: string[]
  recommendations: string[]
  pathologies: Array<{ name: string; location: string; severity: string; confidence: number }>
}> {
  const prompt = `Analyze this dental radiograph description and provide findings.

X-ray Type: ${input.xray_type.toUpperCase()}
Description: ${input.description}
Teeth Involved (FDI): ${input.tooth_numbers?.join(', ') || 'Not specified'}
Patient Age: ${input.patient_age || 'Unknown'}
Clinical Symptoms: ${input.clinical_symptoms || 'Not provided'}

Respond ONLY with valid JSON:
{
  "findings": ["string"],
  "impressions": ["string"],
  "recommendations": ["string"],
  "pathologies": [
    {
      "name": "string",
      "location": "string",
      "severity": "mild|moderate|severe",
      "confidence": 0-100
    }
  ]
}`

  const result = await runDentalAI('xray_analysis', prompt)
  try {
    const clean = result.replace(/```json|```/g, '').trim()
    return JSON.parse(clean)
  } catch {
    return { findings: [], impressions: [], recommendations: [], pathologies: [] }
  }
}

export async function generateTreatmentPlan(patientData: {
  diagnoses: string[]
  existing_conditions: string[]
  patient_age: number
  medical_history: string[]
  budget_constraint?: string
}): Promise<{
  plan_title: string
  phases: Array<{
    phase_number: number
    phase_name: string
    procedures: Array<{
      name: string
      priority: string
      reason: string
      estimated_visits: number
    }>
  }>
  total_estimated_duration: string
  special_considerations: string[]
}> {
  const prompt = `Create a comprehensive dental treatment plan for this patient.

Patient:
- Age: ${patientData.patient_age}
- Diagnoses: ${patientData.diagnoses.join(', ')}
- Existing Conditions: ${patientData.existing_conditions.join(', ')}
- Medical History: ${patientData.medical_history.join(', ')}
- Budget: ${patientData.budget_constraint || 'No specific constraint'}

Respond ONLY with valid JSON:
{
  "plan_title": "string",
  "phases": [
    {
      "phase_number": 1,
      "phase_name": "string",
      "procedures": [
        {
          "name": "string",
          "priority": "urgent|high|medium|low",
          "reason": "string",
          "estimated_visits": 1
        }
      ]
    }
  ],
  "total_estimated_duration": "string",
  "special_considerations": ["string"]
}`

  const result = await runDentalAI('treatment_planning', prompt)
  try {
    const clean = result.replace(/```json|```/g, '').trim()
    return JSON.parse(clean)
  } catch {
    return { plan_title: '', phases: [], total_estimated_duration: '', special_considerations: [] }
  }
}

export async function checkDrugInteractions(drugs: string[]): Promise<AIDrugInteraction> {
  const prompt = `Check for drug interactions in this dental prescription list: ${drugs.join(', ')}

Consider common dental drugs: antibiotics (amoxicillin, metronidazole, clindamycin), analgesics (ibuprofen, paracetamol, tramadol), local anesthetics (lidocaine, articaine), and their interactions with patient's other medications.

Respond ONLY with valid JSON:
{
  "safe": true/false,
  "interactions": [
    {
      "drug1": "string",
      "drug2": "string",
      "severity": "mild|moderate|severe|contraindicated",
      "description": "string"
    }
  ],
  "recommendations": ["string"]
}`

  const result = await runDentalAI('drug_interaction', prompt)
  try {
    const clean = result.replace(/```json|```/g, '').trim()
    return JSON.parse(clean)
  } catch {
    return { safe: true, interactions: [], recommendations: [] }
  }
}

export async function generateClinicalNote(data: {
  chief_complaint: string
  findings: string
  procedures_done: string[]
  patient_instructions: string[]
}): Promise<string> {
  const prompt = `Write a professional dental clinical note (SOAP format) for:

Chief Complaint: ${data.chief_complaint}
Clinical Findings: ${data.findings}
Procedures Performed: ${data.procedures_done.join(', ')}
Patient Instructions Given: ${data.patient_instructions.join(', ')}

Write a concise, professional clinical note suitable for medical records.`

  return await runDentalAI('clinical_note', prompt)
}

export async function chatWithDentalAI(
  message: string,
  conversationHistory: Array<{ role: 'user' | 'assistant'; content: string }>
): Promise<string> {
  const response = await fetch('/api/ai/dental', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      session_type: 'chat',
      message,
      history: conversationHistory,
    }),
  })

  if (!response.ok) throw new Error('AI chat failed')
  const data = await response.json()
  return data.response
}
