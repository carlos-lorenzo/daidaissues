import type { StructuredLogFields } from "@/lib/validation/schemas";

export interface RetrievedChunk {
  sourceType: "log" | "project_document_chunk";
  sourceId: string;
  projectId: string | null;
  content: string;
  similarity: number;
}

export interface EmbeddingProvider {
  readonly dimensions: number;
  readonly modelId: string;
  embed(texts: string[]): Promise<number[][]>;
}

export interface TextProvider {
  structureLog(rawText: string): Promise<StructuredLogFields>;
  synthesizeAnswer(query: string, context: RetrievedChunk[]): AsyncIterable<string>;
}

export interface TranscriptionProvider {
  transcribe(audio: Blob, mimeType: string): Promise<{ text: string; confidence?: number }>;
}
