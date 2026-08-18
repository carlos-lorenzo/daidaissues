import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { bucketForKind, type AttachmentKind } from "@/lib/constants";

type Params = Promise<{ id: string }>;

export async function DELETE(_request: NextRequest, { params }: { params: Params }) {
  const { id } = await params;
  const supabase = createServiceRoleClient();

  const { data: attachment } = await supabase.from("attachments").select("*").eq("id", id).single();
  if (!attachment) return NextResponse.json({ error: "Adjunto no encontrado." }, { status: 404 });

  const bucket = bucketForKind(attachment.kind as AttachmentKind);
  await supabase.storage.from(bucket).remove([attachment.storage_path]);

  const { error } = await supabase.from("attachments").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
