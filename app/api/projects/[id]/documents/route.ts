import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { createDocumentSchema } from "@/lib/validation/schemas";
import { extractPdfText } from "@/lib/documents";
import { chunkText } from "@/lib/rag/chunk";
import { upsertEmbeddings } from "@/lib/rag/upsert";

export const maxDuration = 60;

type Params = Promise<{ id: string }>;

export async function GET(_request: NextRequest, { params }: { params: Params }) {
  const { id } = await params;
  const supabase = createServiceRoleClient();
  const { data, error } = await supabase
    .from("project_documents")
    .select("*")
    .eq("project_id", id)
    .order("created_at", { ascending: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ documents: data });
}

export async function POST(request: NextRequest, { params }: { params: Params }) {
  const { id: projectId } = await params;
  const body = await request.json().catch(() => null);
  const parsed = createDocumentSchema.safeParse({ ...body, project_id: projectId });
  if (!parsed.success) {
    return NextResponse.json({ error: "Solicitud inválida.", details: parsed.error.flatten() }, { status: 400 });
  }

  const supabase = createServiceRoleClient();
  let rawText = parsed.data.raw_text?.trim() || null;

  // If a PDF was uploaded and no text was pasted directly, extract it server-side.
  if (!rawText && parsed.data.storage_path && parsed.data.storage_path.toLowerCase().endsWith(".pdf")) {
    const { data: file, error: downloadError } = await supabase.storage
      .from("lab-files")
      .download(parsed.data.storage_path);
    if (!downloadError && file) {
      const bytes = new Uint8Array(await file.arrayBuffer());
      rawText = await extractPdfText(bytes);
    }
  }

  const { data: doc, error } = await supabase
    .from("project_documents")
    .insert({
      project_id: projectId,
      title: parsed.data.title,
      doc_type: parsed.data.doc_type,
      storage_path: parsed.data.storage_path ?? null,
      raw_text: rawText,
    })
    .select()
    .single();

  if (error || !doc) return NextResponse.json({ error: error?.message || "No se pudo crear el documento." }, { status: 500 });

  let chunkCount = 0;
  if (rawText) {
    const chunks = chunkText(rawText);
    if (chunks.length > 0) {
      const { data: insertedChunks, error: chunkError } = await supabase
        .from("document_chunks")
        .insert(chunks.map((content, i) => ({ project_document_id: doc.id, chunk_index: i, content })))
        .select();

      if (!chunkError && insertedChunks) {
        chunkCount = insertedChunks.length;
        await upsertEmbeddings(
          insertedChunks.map((c) => ({
            sourceType: "project_document_chunk" as const,
            sourceId: c.id,
            projectId,
            content: c.content,
          }))
        );
      }
    }
  }

  return NextResponse.json({ document: doc, chunkCount }, { status: 201 });
}
