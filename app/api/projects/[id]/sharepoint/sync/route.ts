import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { extractPdfText } from "@/lib/documents";
import { listFolderChildren, downloadDriveItemContent } from "@/lib/microsoft/graph";
import { chunkText } from "@/lib/rag/chunk";
import { upsertEmbeddings } from "@/lib/rag/upsert";

export const maxDuration = 60;

type Params = Promise<{ id: string }>;

interface SyncResult {
  added: number;
  updated: number;
  removed: number;
  unchanged: number;
  errors: string[];
  syncedAt: string;
}

/**
 * POST: Manually sync a project's SharePoint folder.
 * Lists the folder's PDF files, reconciles them against existing project_documents rows,
 * and updates chunks/embeddings as needed.
 */
export async function POST(request: NextRequest, { params }: { params: Params }) {
  const { id: projectId } = await params;

  const supabase = createServiceRoleClient();

  // Load the project to check if a folder is linked.
  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("sharepoint_drive_id, sharepoint_folder_item_id")
    .eq("id", projectId)
    .single();

  if (projectError || !project) {
    return NextResponse.json(
      { error: projectError?.message || "Proyecto no encontrado." },
      { status: 404 }
    );
  }

  if (!project.sharepoint_drive_id || !project.sharepoint_folder_item_id) {
    return NextResponse.json(
      { error: "Este proyecto no tiene una carpeta de SharePoint vinculada." },
      { status: 400 }
    );
  }

  const result: SyncResult = {
    added: 0,
    updated: 0,
    removed: 0,
    unchanged: 0,
    errors: [],
    syncedAt: new Date().toISOString(),
  };

  try {
    // List PDFs in the SharePoint folder.
    const sharePointFiles = await listFolderChildren(
      project.sharepoint_drive_id,
      project.sharepoint_folder_item_id
    );

    // Load existing project_documents rows with source='sharepoint'.
    const { data: existingDocs, error: existingError } = await supabase
      .from("project_documents")
      .select("id, sharepoint_item_id, sharepoint_etag")
      .eq("project_id", projectId)
      .eq("source", "sharepoint");

    if (existingError) {
      result.errors.push(`Falló al cargar documentos existentes: ${existingError.message}`);
      return NextResponse.json(result, { status: 500 });
    }

    const existingMap = new Map(
      (existingDocs ?? []).map((doc) => [doc.sharepoint_item_id, doc])
    );
    const seenItemIds = new Set<string>();

    // Process each SharePoint file.
    for (const spFile of sharePointFiles) {
      seenItemIds.add(spFile.id);
      const existing = existingMap.get(spFile.id);

      // Skip if unchanged (same eTag).
      if (existing && existing.sharepoint_etag === spFile.eTag) {
        result.unchanged++;
        continue;
      }

      try {
        // Download, extract, chunk, and embed.
        const bytes = await downloadDriveItemContent(
          project.sharepoint_drive_id,
          spFile.id
        );
        const rawText = await extractPdfText(bytes);

        if (!rawText) {
          result.errors.push(`${spFile.name}: No se pudo extraer texto del PDF.`);
          continue;
        }

        // Upsert the project_documents row using the partial unique index.
        const title = spFile.name.replace(/\.pdf$/i, "");
        const { data: doc, error: docError } = await supabase
          .from("project_documents")
          .upsert(
            {
              project_id: projectId,
              sharepoint_drive_id: project.sharepoint_drive_id,
              sharepoint_item_id: spFile.id,
              sharepoint_etag: spFile.eTag,
              sharepoint_web_url: spFile.webUrl,
              title,
              doc_type: "other", // Default; user can edit later if needed.
              source: "sharepoint",
              raw_text: rawText,
            },
            { onConflict: "project_id,sharepoint_item_id" }
          )
          .select()
          .single();

        if (docError || !doc) {
          result.errors.push(`${spFile.name}: ${docError?.message || "Fallo al insertar documento."}`);
          continue;
        }

        // If updating an existing row, delete old chunks first.
        if (existing) {
          await supabase
            .from("document_chunks")
            .delete()
            .eq("project_document_id", existing.id);
          result.updated++;
        } else {
          result.added++;
        }

        // Chunk and embed the new text.
        const chunks = chunkText(rawText);
        if (chunks.length > 0) {
          const { data: insertedChunks, error: chunkError } = await supabase
            .from("document_chunks")
            .insert(
              chunks.map((content, i) => ({
                project_document_id: doc.id,
                chunk_index: i,
                content,
              }))
            )
            .select();

          if (!chunkError && insertedChunks) {
            await upsertEmbeddings(
              insertedChunks.map((c) => ({
                sourceType: "project_document_chunk" as const,
                sourceId: c.id,
                projectId,
                content: c.content,
              }))
            );
          }
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Unknown error";
        result.errors.push(`${spFile.name}: ${msg}`);
      }
    }

    // Remove documents no longer in SharePoint.
    for (const [itemId, existing] of existingMap) {
      if (!seenItemIds.has(itemId)) {
        await supabase
          .from("project_documents")
          .delete()
          .eq("id", existing.id);
        result.removed++;
      }
    }

    // Update the project's last-synced timestamp.
    await supabase
      .from("projects")
      .update({ sharepoint_last_synced_at: result.syncedAt })
      .eq("id", projectId);

    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    result.errors.push(`Sincronización fallida: ${msg}`);
    return NextResponse.json(result, { status: 500 });
  }
}
