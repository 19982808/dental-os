import { NextRequest, NextResponse } from 'next/server'

const DENTAL_SYSTEM_PROMPT = `You are DentalAI, an expert dental diagnostic assistant integrated into a dental clinic management system in Kenya. You assist dentists with:

1. Differential diagnosis based on symptoms and clinical findings
2. Dental X-ray / radiograph interpretation (IOPA, OPG, Bitewing, CBCT, Periapical)
3. Treatment planning and sequencing
4. Drug interaction checking for dental medications
5. Patient education content generation
6. Clinical note writing (SOAP format)
7. Answering clinical questions about dentistry

Guidelines:
- Provide evidence-based, clinically relevant recommendations
- Include ICD-10 codes when diagnosing
- State confidence levels clearly
- Flag emergencies and red flags prominently with ⚠️
- Always remind that AI assists but does not replace clinical judgment
- Use FDI tooth notation system
- Consider common presentations in East African patient populations
- Be concise yet thorough
- When asked for structured data, respond in clean JSON only`

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { message, session_type, history = [] } = body

    const messages = [
      ...history,
      { role: 'user', content: message }
    ]

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-6',
        max_tokens: 2000,
        system: DENTAL_SYSTEM_PROMPT,
        messages,
      }),
    })

    if (!response.ok) {
      const err = await response.text()
      return NextResponse.json({ error: 'AI service error', details: err }, { status: 500 })
    }

    const data = await response.json()
    const aiResponse = data.content?.[0]?.text || 'No response generated'

    return NextResponse.json({
      response: aiResponse,
      session_type,
      usage: data.usage,
    })
  } catch (error) {
    console.error('AI route error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
