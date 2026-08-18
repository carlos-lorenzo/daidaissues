import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { createAttachmentSchema } from "@/lib/validation/schemas";

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = createAttachmentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Solicitud inválida.", details: parsed.error.flatten() }, { status: 400 });
  }

  const { logId, projectId, storagePath, fileName, mimeType, sizeBytes, kind } = parsed.data;
  if (!logId && !projectId) {
    return NextResponse.json({ error: "Se requiere logId o projectId." }, { status: 400 });
  }

  const supabase = createServiceRoleClient();
  const { data, error } = await supabase
    .from("attachments")
    .insert({
      log_id: logId ?? null,
      project_id: projectId ?? null,
      storage_path: storagePath,
      file_name: fileName,
      mime_type: mimeType,
      size_bytes: sizeBytes,
      kind,
    })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ attachment: data }, { status: 201 });
}
