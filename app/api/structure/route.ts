import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getTextProvider } from "@/lib/ai/config";

export const maxDuration = 30;

export async function POST(request: NextRequest) {
  let rawText: unknown;
  try {
    const body = await request.json();
    rawText = body.raw_text;
  } catch {
    return NextResponse.json({ error: "Solicitud inválida." }, { status: 400 });
  }

  if (typeof rawText !== "string" || rawText.trim().length === 0) {
    return NextResponse.json({ error: "raw_text es obligatorio." }, { status: 400 });
  }

  try {
    const fields = await getTextProvider().structureLog(rawText);
    return NextResponse.json({ fields });
  } catch (err) {
    console.error("Structuring failed:", err);
    return NextResponse.json({ error: "No se pudo estructurar el texto con la IA." }, { status: 502 });
  }
}
