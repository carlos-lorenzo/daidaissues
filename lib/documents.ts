import "server-only";
import { extractText } from "unpdf";

/** Extracts plain text from a PDF's raw bytes. Returns null if extraction fails (e.g. scanned/image-only PDF). */
export async function extractPdfText(bytes: Uint8Array): Promise<string | null> {
  try {
    const { text } = await extractText(bytes, { mergePages: true });
    const trimmed = text.trim();
    return trimmed.length > 0 ? trimmed : null;
  } catch (err) {
    console.error("PDF text extraction failed:", err);
    return null;
  }
}
