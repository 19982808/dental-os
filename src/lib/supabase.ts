// ============================================================
// SUPABASE CLIENT - Browser + Server
// ============================================================
import { createBrowserClient } from '@supabase/ssr'

// Browser client (use in React components / client components)
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}

// Admin client - server-side ONLY, never import in client components
export function createAdminClient() {
  // Dynamic import to avoid bundling service role key in client
  const { createClient: createSupabaseClient } = require('@supabase/supabase-js')
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )
}
