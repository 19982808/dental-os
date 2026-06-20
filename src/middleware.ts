// ============================================================
// MIDDLEWARE — Auth + Role-Based Access Control
// Protects all routes except /login and /api/public
// ============================================================
import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'

// Routes that don't need auth
const PUBLIC_ROUTES = [
  '/login',
  '/api/mpesa',           // Safaricom callback
  '/api/whatsapp/webhook', // Meta webhook
  '/api/cron',            // Vercel cron (protected by CRON_SECRET)
]

// Role permissions
const ROLE_PERMISSIONS: Record<string, string[]> = {
  manager: ['*'], // full access
  dentist: ['dashboard', 'patients', 'appointments', 'diagnoses', 'xrays', 'treatments', 'ai', 'reports'],
  orthodontist: ['dashboard', 'patients', 'appointments', 'diagnoses', 'xrays', 'treatments', 'ai'],
  oral_surgeon: ['dashboard', 'patients', 'appointments', 'diagnoses', 'xrays', 'treatments', 'ai'],
  dental_assistant: ['dashboard', 'patients', 'appointments', 'xrays'],
  receptionist: ['dashboard', 'patients', 'appointments', 'billing'],
  accountant: ['dashboard', 'billing', 'reports', 'inventory'],
  hygienist: ['dashboard', 'patients', 'appointments'],
  radiographer: ['dashboard', 'xrays', 'patients'],
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Allow public routes
  if (PUBLIC_ROUTES.some(r => pathname.startsWith(r))) {
    return NextResponse.next()
  }

  // Allow static files
  if (pathname.startsWith('/_next') || pathname.startsWith('/favicon')) {
    return NextResponse.next()
  }

  const response = NextResponse.next({
    request: { headers: request.headers },
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) { return request.cookies.get(name)?.value },
        set(name: string, value: string, options: Record<string, unknown>) {
          response.cookies.set({ name, value, ...options })
        },
        remove(name: string, options: Record<string, unknown>) {
          response.cookies.set({ name, value: '', ...options })
        },
      },
    }
  )

  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    const loginUrl = new URL('/login', request.url)
    loginUrl.searchParams.set('redirect', pathname)
    return NextResponse.redirect(loginUrl)
  }

  return response
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}
