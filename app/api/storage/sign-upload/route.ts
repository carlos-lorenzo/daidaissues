import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { signUploadRequestSchema } from "@/lib/validation/schemas";

/**
 * Mints a short-lived signed upload URL so the browser can PUT the file
 * directly to Supabase Storage — never proxied through this Next.js route —
 * which avoids Vercel's serverless body-size limit for large schematic PDFs.
 * Buckets stay fully private; this signed token is the only thing that
 * authorizes the upload.
 */
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = signUploadRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Solicitud inválida.", details: parsed.error.flatten() }, { status: 400 });
  }

  const { bucket, fileName, scopeType, scopeId } = parsed.data;
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const path = `${scopeType}s/${scopeId}/${randomUUID()}-${safeName}`;

  const supabase = createServiceRoleClient();
  const { data, error } = await supabase.storage.from(bucket).createSignedUploadUrl(path);

  if (error || !data) {
    return NextResponse.json({ error: error?.message || "No se pudo generar la URL de subida." }, { status: 500 });
  }

  return NextResponse.json({ path: data.path, token: data.token, bucket });
}
