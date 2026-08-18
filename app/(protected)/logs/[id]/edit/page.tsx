import { notFound } from "next/navigation";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { getSignedUrl } from "@/lib/supabase/signed-url";
import { bucketForKind, type AttachmentKind } from "@/lib/constants";
import { LogEditForm } from "@/components/log-edit-form";

export const dynamic = "force-dynamic";

export default async function EditLogPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = createServiceRoleClient();

  const [{ data: log }, { data: attachments }, { data: projects }] = await Promise.all([
    supabase.from("logs").select("*").eq("id", id).single(),
    supabase.from("attachments").select("*").eq("log_id", id).order("created_at", { ascending: true }),
    supabase.from("projects").select("id, name").order("name", { ascending: true }),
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
      <div>
        <h1 className="text-xl font-semibold text-foreground">Editar registro</h1>
      </div>
      <LogEditForm
        logId={log.id}
        projects={projects ?? []}
        initial={{
          project_id: log.project_id,
          board_name: log.board_name,
          workflow_stage: log.workflow_stage,
          symptom: log.symptom,
          root_cause: log.root_cause,
          solution: log.solution,
          raw_text: log.raw_text,
        }}
        attachments={attachmentsWithUrls}
      />
    </div>
  );
}
