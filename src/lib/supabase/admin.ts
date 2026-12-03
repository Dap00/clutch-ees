import { createClient } from "@supabase/supabase-js";

// Server-only client that bypasses row-level security. It is used only in server code to read
// correct answers and mark tests. Never import this into a "use client" file, and never give
// SUPABASE_SERVICE_ROLE_KEY a NEXT_PUBLIC_ prefix, because that would publish the key.
export function createAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );
}
