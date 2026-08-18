import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { updateLogSchema } from "@/lib/validation/schemas";
import { buildLogEmbeddingSourceText } from "@/lib/logs";
import { upsertEmbedding } from "@/lib/rag/upsert";

type Params = Promise<{ id: string }>;

export async function GET(_request: NextRequest, { params }: { params: Params }) {
  const { id } = await params;
  const supabase = createServiceRoleClient();

  const [{ data: log, error }, { data: attachments }] = await Promise.all([
    supabase.from("logs").select("*").eq("id", id).single(),
    supabase.from("attachments").select("*").eq("log_id", id).order("created_at", { ascending: true }),
  ]);

  if (error || !log) return NextResponse.json({ error: "Registro no encontrado." }, { status: 404 });
  return NextResponse.json({ log, attachments: attachments ?? [] });
}

export async function PATCH(request: NextRequest, { params }: { params: Params }) {
  const { id } = await params;
  const body = await request.json().catch(() => null);
  const parsed = updateLogSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Solicitud inválida.", details: parsed.error.flatten() }, { status: 400 });
  }

  const supabase = createServiceRoleClient();
  const { data: updated, error } = await supabase
    .from("logs")
    .update(parsed.data)
    .eq("id", id)
    .select()
    .single();

  if (error || !updated) {
    return NextResponse.json({ error: error?.message || "Registro no encontrado." }, { status: 404 });
  }

  // Re-embed whenever content fields changed or the log is being finalized,
  // so RAG search never serves stale content (see risk noted in the plan).
  const contentFieldsChanged = ["board_name", "workflow_stage", "symptom", "root_cause", "solution", "raw_text"].some(
    (key) => key in parsed.data
  );
  const isFinalizing = parsed.data.status === "reviewed" || parsed.data.status === "published";

  if (contentFieldsChanged || isFinalizing) {
    const embeddingSourceText = buildLogEmbeddingSourceText(updated);
    await Promise.all([
      upsertEmbedding({
        sourceType: "log",
        sourceId: updated.id,
        projectId: updated.project_id,
        content: embeddingSourceText,
      }),
      supabase.from("logs").update({ embedding_source_text: embeddingSourceText }).eq("id", id),
    ]);
  }

  return NextResponse.json({ log: updated });
}

export async function DELETE(_request: NextRequest, { params }: { params: Params }) {
  const { id } = await params;
  const supabase = createServiceRoleClient();
  const { error } = await supabase.from("logs").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
