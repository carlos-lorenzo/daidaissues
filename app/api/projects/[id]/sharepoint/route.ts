import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { linkSharepointFolderSchema } from "@/lib/validation/schemas";
import { resolveSharingLink } from "@/lib/microsoft/graph";

type Params = Promise<{ id: string }>;

/**
 * POST: Link a project to a SharePoint folder.
 * Body: { shareUrl: string } — a SharePoint folder sharing link.
 * Returns the updated project row.
 */
export async function POST(request: NextRequest, { params }: { params: Params }) {
  const { id: projectId } = await params;
  const body = await request.json().catch(() => null);
  const parsed = linkSharepointFolderSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Solicitud inválida.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    // Resolve the sharing link to get site/drive/item ids.
    const folderInfo = await resolveSharingLink(parsed.data.shareUrl);

    // Update the project with SharePoint folder metadata.
    const supabase = createServiceRoleClient();
    const { data: project, error } = await supabase
      .from("projects")
      .update({
        sharepoint_site_id: folderInfo.siteId,
        sharepoint_drive_id: folderInfo.driveId,
        sharepoint_folder_item_id: folderInfo.itemId,
        sharepoint_folder_name: folderInfo.name,
      })
      .eq("id", projectId)
      .select()
      .single();

    if (error || !project) {
      return NextResponse.json(
        { error: error?.message || "No se pudo actualizar el proyecto." },
        { status: 500 }
      );
    }

    return NextResponse.json({ project }, { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("SharePoint link error:", message);
    return NextResponse.json(
      { error: `No se pudo resolver el enlace de SharePoint. Verifica que sea un enlace para compartir una carpeta y que la app tenga acceso. (${message})` },
      { status: 400 }
    );
  }
}

/**
 * DELETE: Unlink a project's SharePoint folder.
 * Sets all sharepoint_* columns back to null.
 * Existing project_documents rows with source='sharepoint' are left as orphaned historical records.
 */
export async function DELETE(request: NextRequest, { params }: { params: Params }) {
  const { id: projectId } = await params;

  const supabase = createServiceRoleClient();
  const { data: project, error } = await supabase
    .from("projects")
    .update({
      sharepoint_site_id: null,
      sharepoint_drive_id: null,
      sharepoint_folder_item_id: null,
      sharepoint_folder_name: null,
      sharepoint_last_synced_at: null,
    })
    .eq("id", projectId)
    .select()
    .single();

  if (error || !project) {
    return NextResponse.json(
      { error: error?.message || "No se pudo actualizar el proyecto." },
      { status: 500 }
    );
  }

  return NextResponse.json({ project }, { status: 200 });
}
