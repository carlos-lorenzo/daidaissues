"use client";

import { createClient } from "@supabase/supabase-js";

/**
 * Anon-key Supabase client for the browser. It only ever performs the final
 * `uploadToSignedUrl` PUT after the server has minted a short-lived signed
 * upload token (see app/api/storage/sign-upload/route.ts) — Storage RLS
 * denies the anon key everything else by default, so this key alone grants
 * no access.
 */
export function createBrowserSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY.");
  }

  return createClient(url, anonKey, {
    auth: { persistSession: false },
  });
}
