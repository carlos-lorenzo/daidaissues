import Link from "next/link";
import { notFound } from "next/navigation";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { getSignedUrl } from "@/lib/supabase/signed-url";
import { bucketForKind, WORKFLOW_STAGE_LABELS, type AttachmentKind, type WorkflowStage } from "@/lib/constants";
import { Card, Badge } from "@/components/ui/card";
import { ButtonLink } from "@/components/ui/button";
import { DeleteButton } from "@/components/delete-button";
import { ProjectDocumentUploader } from "@/components/project-document-uploader";
import { AttachmentsUploader } from "@/components/attachments-uploader";

export const dynamic = "force-dynamic";

export default async function ProjectDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = createServiceRoleClient();

  const [{ data: project }, { data: documents }, { data: attachments }, { data: logs }] = await Promise.all([
    supabase.from("projects").select("*").eq("id", id).single(),
    supabase.from("project_documents").select("*").eq("project_id", id).order("created_at", { ascending: false }),
    supabase.from("attachments").select("*").eq("project_id", id).order("created_at", { ascending: true }),
    supabase
      .from("logs")
      .select("id, board_name, symptom, workflow_stage")
      .eq("project_id", id)
      .order("created_at", { ascending: false }),
  ]);

  if (!project) notFound();

  const attachmentsWithUrls = await Promise.all(
    (attachments ?? []).map(async (a) => ({
      ...a,
      url: await getSignedUrl(bucketForKind(a.kind as AttachmentKind), a.storage_path),
    }))
  );

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-foreground">{project.name}</h1>
          {project.description && <p className="mt-1 text-sm text-foreground-muted">{project.description}</p>}
        </div>
        <div className="flex shrink-0 gap-2">
          <ButtonLink href={`/projects/${project.id}/edit`} variant="secondary">
            Editar
          </ButtonLink>
          <DeleteButton
            endpoint={`/api/projects/${project.id}`}
            redirectTo="/projects"
            confirmMessage="¿Eliminar este proyecto? También se eliminarán sus registros asociados (se desvincularán) y documentos."
          />
        </div>
      </div>

      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-foreground">Documentación y esquemáticos</h2>
        </div>
        <ProjectDocumentUploader projectId={project.id} initialDocuments={documents ?? []} />
      </div>

      <div>
        <h2 className="mb-3 text-sm font-semibold text-foreground">Otros adjuntos (fotos, PDFs)</h2>
        <Card>
          <AttachmentsUploader scopeType="project" scopeId={project.id} initialAttachments={attachmentsWithUrls} />
        </Card>
      </div>

      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-foreground">Registros de este proyecto</h2>
          <Link href={`/logs/new`} className="text-xs text-accent hover:underline">
            Nuevo registro
          </Link>
        </div>
        {!logs || logs.length === 0 ? (
          <Card>
            <p className="text-sm text-foreground-muted">Aún no hay registros para este proyecto.</p>
          </Card>
        ) : (
          <div className="space-y-2">
            {logs.map((log) => (
              <Link key={log.id} href={`/logs/${log.id}`}>
                <Card className="transition hover:border-accent/50">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">
                        {log.board_name || "Sin nombre de placa"}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-foreground-muted">
                        {log.symptom || "Sin síntoma registrado"}
                      </p>
                    </div>
                    <Badge tone="accent">{WORKFLOW_STAGE_LABELS[log.workflow_stage as WorkflowStage]}</Badge>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
