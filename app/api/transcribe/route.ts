import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getTranscriptionProvider } from "@/lib/ai/config";

export const maxDuration = 60;

export async function POST(request: NextRequest) {
  const formData = await request.formData().catch(() => null);
  const audio = formData?.get("audio");

  if (!audio || !(audio instanceof Blob)) {
    return NextResponse.json({ error: "Se requiere un archivo de audio." }, { status: 400 });
  }

  try {
    const result = await getTranscriptionProvider().transcribe(audio, audio.type || "audio/webm");
    return NextResponse.json(result);
  } catch (err) {
    console.error("Transcription failed:", err);
    return NextResponse.json({ error: "No se pudo transcribir el audio." }, { status: 502 });
  }
}
