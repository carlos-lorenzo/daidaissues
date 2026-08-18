import "server-only";
import { GeminiEmbeddingProvider, GeminiTextProvider } from "@/lib/ai/providers/gemini";
import { GroqTranscriptionProvider } from "@/lib/ai/providers/groq";
import type { EmbeddingProvider, TextProvider, TranscriptionProvider } from "@/lib/ai/types";

/**
 * Provider factory, keyed off env vars so swapping providers later touches
 * only this file (plus a new adapter under lib/ai/providers/*), never the
 * call sites in app/api/*.
 */
export function getTextProvider(): TextProvider {
  const provider = process.env.AI_TEXT_PROVIDER || "gemini";
  switch (provider) {
    case "gemini":
      return new GeminiTextProvider();
    default:
      throw new Error(`Unknown AI_TEXT_PROVIDER: ${provider}`);
  }
}

export function getEmbeddingProvider(): EmbeddingProvider {
  const provider = process.env.AI_EMBEDDING_PROVIDER || "gemini";
  switch (provider) {
    case "gemini":
      return new GeminiEmbeddingProvider();
    default:
      throw new Error(`Unknown AI_EMBEDDING_PROVIDER: ${provider}`);
  }
}

export function getTranscriptionProvider(): TranscriptionProvider {
  const provider = process.env.AI_TRANSCRIPTION_PROVIDER || "groq";
  switch (provider) {
    case "groq":
      return new GroqTranscriptionProvider();
    default:
      throw new Error(`Unknown AI_TRANSCRIPTION_PROVIDER: ${provider}`);
  }
}
