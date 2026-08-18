import "server-only";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { getEmbeddingProvider } from "@/lib/ai/config";

interface UpsertEmbeddingInput {
  sourceType: "log" | "project_document_chunk";
  sourceId: string;
  projectId: string | null;
  content: string;
}

/**
 * (Re-)embeds one or more sources and upserts them into the unified
 * `embeddings` table (unique on source_type+source_id, so re-saving a log
 * or re-chunking a document replaces its old vector rather than duplicating).
 * Batches the embedding call — never one request per item — to stay within
 * free-tier rate limits.
 */
export async function upsertEmbeddings(inputs: UpsertEmbeddingInput[]): Promise<void> {
  if (inputs.length === 0) return;

  const embeddingProvider = getEmbeddingProvider();
  const vectors = await embeddingProvider.embed(inputs.map((i) => i.content));

  const supabase = createServiceRoleClient();
  const rows = inputs.map((input, i) => ({
    source_type: input.sourceType,
    source_id: input.sourceId,
    project_id: input.projectId,
    content: input.content,
    embedding: vectors[i],
    embedding_model: embeddingProvider.modelId,
  }));

  const { error } = await supabase.from("embeddings").upsert(rows, {
    onConflict: "source_type,source_id",
  });

  if (error) {
    throw new Error(`Failed to upsert embeddings: ${error.message}`);
  }
}

export async function upsertEmbedding(input: UpsertEmbeddingInput): Promise<void> {
  return upsertEmbeddings([input]);
}
