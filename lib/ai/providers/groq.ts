import type { TranscriptionProvider } from "@/lib/ai/types";

interface GroqSegment {
  avg_logprob?: number;
}

interface GroqTranscriptionResponse {
  text: string;
  segments?: GroqSegment[];
}

/**
 * Groq Whisper transcription — a single multipart/form-data fetch to Groq's
 * OpenAI/Whisper-compatible endpoint. No SDK needed. Free tier, very fast
 * (LPU inference), which matters for the "quick" in Quick-Log voice notes.
 */
export class GroqTranscriptionProvider implements TranscriptionProvider {
  private readonly modelId: string;

  constructor(modelId = process.env.GROQ_WHISPER_MODEL || "whisper-large-v3-turbo") {
    this.modelId = modelId;
  }

  async transcribe(audio: Blob, mimeType: string): Promise<{ text: string; confidence?: number }> {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      throw new Error("Missing GROQ_API_KEY env var.");
    }

    const extension = mimeType.includes("webm") ? "webm" : mimeType.includes("mp4") ? "m4a" : "wav";
    const form = new FormData();
    form.append("file", audio, `note.${extension}`);
    form.append("model", this.modelId);
    form.append("response_format", "verbose_json");

    const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}` },
      body: form,
    });

    if (!res.ok) {
      const errorBody = await res.text().catch(() => "");
      throw new Error(`Groq transcription failed (${res.status}): ${errorBody}`);
    }

    const data = (await res.json()) as GroqTranscriptionResponse;

    // Whisper doesn't return a single "confidence" score; approximate one
    // from segment avg_logprob (closer to 0 = more confident) when present.
    let confidence: number | undefined;
    if (data.segments && data.segments.length > 0) {
      const avg =
        data.segments.reduce((sum, s) => sum + (s.avg_logprob ?? 0), 0) / data.segments.length;
      confidence = Math.max(0, Math.min(1, 1 + avg / 2));
    }

    return { text: data.text.trim(), confidence };
  }
}
