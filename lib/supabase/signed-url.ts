import "server-only";
import { createServiceRoleClient } from "@/lib/supabase/server";

/** Mints a short-lived signed download URL for a private Storage object. Never a permanent public link. */
export async function getSignedUrl(
  bucket: "voice-notes" | "lab-files",
  path: string,
  expiresInSeconds = 3600
): Promise<string | null> {
  const supabase = createServiceRoleClient();
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, expiresInSeconds);
  if (error || !data) return null;
  return data.signedUrl;
}
