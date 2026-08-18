import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/server";

type Params = Promise<{ id: string; docId: string }>;

export async function DELETE(_request: NextRequest, { params }: { params: Params }) {
  const { docId } = await params;
  const supabase = createServiceRoleClient();

  const { data: doc } = await supabase.from("project_documents").select("storage_path").eq("id", docId).single();
  if (doc?.storage_path) {
    await supabase.storage.from("lab-files").remove([doc.storage_path]);
  }

  // Deleting the document cascades to document_chunks, whose AFTER DELETE
  // trigger cleans up the matching embeddings rows.
  const { error } = await supabase.from("project_documents").delete().eq("id", docId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
