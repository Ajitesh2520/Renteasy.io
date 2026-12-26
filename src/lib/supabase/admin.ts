import { createClient } from "@supabase/supabase-js";

/**
 * Supabase client with the secret key: bypasses row-level security.
 * SERVER ONLY. Import it only from route handlers, never from client components.
 * Every caller must check permissions itself (e.g. the tenant's dues token).
 */
export function createAdminClient() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) throw new Error("SUPABASE_SECRET_KEY is not set");
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
