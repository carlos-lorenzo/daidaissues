import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Service-role Supabase client — full DB/Storage access, bypasses RLS.
 * Server-only (guarded by the `server-only` import): never bundle this into
 * client code. There are no per-user Supabase Auth sessions in this app —
 * all authorization happens in the Next.js layer (see lib/auth/session.ts),
 * so every server route/action goes through this single trusted client.
 */
export function createServiceRoleClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error(
      "Missing Supabase server env vars. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (see .env.local.example)."
    );
  }

  return createClient(url, serviceRoleKey, {
    auth: { persistSession: false },
  });
}
