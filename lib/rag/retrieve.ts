import "server-only";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { getEmbeddingProvider } from "@/lib/ai/config";
import type { RetrievedChunk } from "@/lib/ai/types";

/** Embeds `query` and calls the `match_embeddings` RPC (single HNSW-backed similarity search over logs + doc chunks). */
export async function retrieveRelevantChunks(
  query: string,
  options?: { matchCount?: number; projectId?: string | null }
): Promise<RetrievedChunk[]> {
  const embeddingProvider = getEmbeddingProvider();
  const [queryEmbedding] = await embeddingProvider.embed([query]);

  const supabase = createServiceRoleClient();
  const { data, error } = await supabase.rpc("match_embeddings", {
    query_embedding: queryEmbedding,
    match_count: options?.matchCount ?? 8,
    filter_project_id: options?.projectId ?? null,
  });

  if (error) {
    throw new Error(`match_embeddings RPC failed: ${error.message}`);
  }

  interface MatchRow {
    source_type: string;
    source_id: string;
    project_id: string | null;
    content: string;
    similarity: number;
  }

  return ((data ?? []) as MatchRow[]).map((row) => ({
    sourceType: row.source_type as RetrievedChunk["sourceType"],
    sourceId: row.source_id,
    projectId: row.project_id,
    content: row.content,
    similarity: row.similarity,
  }));
}
