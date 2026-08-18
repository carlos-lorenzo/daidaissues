/**
 * Hand-rolled paragraph/overlap text splitter — deliberately no langchain
 * dependency for a job this small. Splits on blank lines first, then packs
 * paragraphs into chunks up to `maxChars`, with a small overlap between
 * consecutive chunks so context isn't lost at boundaries.
 */
export function chunkText(text: string, maxChars = 1500, overlapChars = 200): string[] {
  const normalized = text.replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];

  const paragraphs = normalized.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const chunks: string[] = [];
  let current = "";

  for (const paragraph of paragraphs) {
    const candidate = current ? `${current}\n\n${paragraph}` : paragraph;
    if (candidate.length <= maxChars) {
      current = candidate;
      continue;
    }

    if (current) chunks.push(current);

    if (paragraph.length <= maxChars) {
      current = paragraph;
    } else {
      // A single paragraph longer than maxChars: hard-split it.
      for (let i = 0; i < paragraph.length; i += maxChars - overlapChars) {
        chunks.push(paragraph.slice(i, i + maxChars));
      }
      current = "";
    }
  }
  if (current) chunks.push(current);

  // Add overlap: prefix each chunk (after the first) with the tail of the previous one.
  return chunks.map((chunk, i) => {
    if (i === 0) return chunk;
    const prevTail = chunks[i - 1].slice(-overlapChars);
    return `${prevTail}\n${chunk}`;
  });
}
