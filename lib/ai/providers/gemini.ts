import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { embedMany, generateObject, streamText } from "ai";
import { structuredLogFieldsSchema, type StructuredLogFields } from "@/lib/validation/schemas";
import { copilotSystemPrompt, copilotUserPrompt, structureLogPrompt } from "@/lib/ai/prompts";
import type { EmbeddingProvider, RetrievedChunk, TextProvider } from "@/lib/ai/types";

function getGoogleProvider() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("Missing GEMINI_API_KEY env var.");
  }
  return createGoogleGenerativeAI({ apiKey });
}

/**
 * Gemini-backed text provider: structures raw log text into fields and
 * synthesizes streamed diagnostic answers for the RAG copilot.
 * Uses Gemini's free tier (gemini-2.5-flash by default) — cheap and fast
 * enough for both structuring and RAG synthesis.
 */
export class GeminiTextProvider implements TextProvider {
  private readonly modelId: string;

  constructor(modelId = process.env.GEMINI_TEXT_MODEL || "gemini-3.6-flash") {
    this.modelId = modelId;
  }

  async structureLog(rawText: string): Promise<StructuredLogFields> {
    const google = getGoogleProvider();
    const { object } = await generateObject({
      model: google(this.modelId),
      schema: structuredLogFieldsSchema,
      prompt: structureLogPrompt(rawText),
    });
    return object;
  }

  synthesizeAnswer(query: string, context: RetrievedChunk[]): AsyncIterable<string> {
    const google = getGoogleProvider();
    const { textStream } = streamText({
      model: google(this.modelId),
      system: copilotSystemPrompt(),
      prompt: copilotUserPrompt(query, context),
    });
    return textStream;
  }
}

/** Gemini `text-embedding-004` — 768-dim vectors, sized to fit the pgvector column without extra tuning. */
export class GeminiEmbeddingProvider implements EmbeddingProvider {
  readonly dimensions: number;
  readonly modelId: string;

  constructor(
    modelId = process.env.GEMINI_EMBEDDING_MODEL || "gemini-embedding-001",
    dimensions = Number(process.env.EMBEDDING_DIMENSIONS || 768)
  ) {
    this.modelId = modelId;
    this.dimensions = dimensions;
  }

  async embed(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) return [];
    const google = getGoogleProvider();
    const { embeddings } = await embedMany({
        model: google.textEmbeddingModel(this.modelId),
        values: texts,
        providerOptions: {
          google: {
            outputDimensionality: this.dimensions, // 768
          },
        },
      });
    return embeddings;
  }
}
