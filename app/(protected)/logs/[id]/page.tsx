import Link from "next/link";
import { notFound } from "next/navigation";
import { FileText, Image as ImageIcon, Paperclip } from "lucide-react";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { getSignedUrl } from "@/lib/supabase/signed-url";
import { bucketForKind, WORKFLOW_STAGE_LABELS, type AttachmentKind } from "@/lib/constants";
import { Card, Badge } from "@/components/ui/card";
import { ButtonLink } from "@/components/ui/button";
import { DeleteButton } from "@/components/delete-button";

export const dynamic = "force-dynamic";

export default async function LogDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = createServiceRoleClient();

  const [{ data: log }, { data: attachments }] = await Promise.all([
    supabase.from("logs").select("*, projects(id, name)").eq("id", id).single(),
    supabase.from("attachments").select("*").eq("log_id", id).order("created_at", { ascending: true }),
  ]);

  if (!log) notFound();

  const attachmentsWithUrls = await Promise.all(
    (attachments ?? []).map(async (a) => ({
      ...a,
      url: await getSignedUrl(bucketForKind(a.kind as AttachmentKind), a.storage_path),
    }))
  );

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="mb-2 flex items-center gap-2">
            <Badge tone="accent">{WORKFLOW_STAGE_LABELS[log.workflow_stage as keyof typeof WORKFLOW_STAGE_LABELS]}</Badge>
            {log.status === "draft" && <Badge tone="warning">Borrador</Badge>}
          </div>
          <h1 className="text-xl font-semibold text-foreground">{log.board_name || "Sin nombre de placa"}</h1>
          {log.projects && (
            <Link href={`/projects/${log.projects.id}`} className="text-sm text-accent hover:underline">
              {log.projects.name}
            </Link>
          )}
        </div>
        <div className="flex shrink-0 gap-2">
          <ButtonLink href={`/logs/${log.id}/edit`} variant="secondary">
            Editar
          </ButtonLink>
          <DeleteButton
            endpoint={`/api/logs/${log.id}`}
            redirectTo="/logs"
            confirmMessage="¿Eliminar este registro? Esta acción no se puede deshacer."
          />
        </div>
      </div>

      <Card className="space-y-4">
        <Field label="Síntoma" value={log.symptom} />
        <Field label="Causa raíz" value={log.root_cause} />
        <Field label="Solución" value={log.solution} />
        <Field label="Nota original" value={log.raw_text} mono />
      </Card>

      {attachmentsWithUrls.length > 0 && (
        <Card>
          <p className="mb-3 text-xs uppercase tracking-wide text-foreground-muted">Adjuntos</p>
          <ul className="space-y-1.5">
            {attachmentsWithUrls.map((a) => (
              <li key={a.id}>
                <a
                  href={a.url ?? undefined}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2 rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground hover:text-accent"
                >
                  {a.mime_type.startsWith("image/") ? (
                    <ImageIcon size={14} />
                  ) : a.mime_type === "application/pdf" ? (
                    <FileText size={14} />
                  ) : (
                    <Paperclip size={14} />
                  )}
                  {a.file_name}
                </a>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

function Field({ label, value, mono }: { label: string; value: string | null; mono?: boolean }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-wide text-foreground-muted">{label}</p>
      <p className={mono ? "mt-1 whitespace-pre-wrap font-mono text-sm text-foreground" : "mt-1 whitespace-pre-wrap text-sm text-foreground"}>
        {value || "—"}
      </p>
    </div>
  );
}
