import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { copilotQuerySchema } from "@/lib/validation/schemas";
import { retrieveRelevantChunks } from "@/lib/rag/retrieve";
import { getTextProvider } from "@/lib/ai/config";

export const maxDuration = 60;

const MAX_SOURCES_IN_HEADER = 5;
const SOURCE_PREVIEW_CHARS = 160;

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = copilotQuerySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Solicitud inválida.", details: parsed.error.flatten() }, { status: 400 });
  }

  const { query, project_id } = parsed.data;

  let chunks;
  try {
    chunks = await retrieveRelevantChunks(query, { projectId: project_id ?? null });
  } catch (err) {
    console.error("RAG retrieval failed:", err);
    return NextResponse.json({ error: "No se pudo consultar la base de conocimiento." }, { status: 502 });
  }

  const textStream = getTextProvider().synthesizeAnswer(query, chunks);

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const part of textStream) {
          controller.enqueue(encoder.encode(part));
        }
        controller.close();
      } catch (err) {
        controller.error(err);
      }
    },
  });

  const sources = chunks.slice(0, MAX_SOURCES_IN_HEADER).map((chunk) => ({
    sourceType: chunk.sourceType,
    sourceId: chunk.sourceId,
    projectId: chunk.projectId,
    similarity: Math.round(chunk.similarity * 100) / 100,
    preview: chunk.content.slice(0, SOURCE_PREVIEW_CHARS),
  }));

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "X-Copilot-Sources": encodeURIComponent(JSON.stringify(sources)),
    },
  });
}
