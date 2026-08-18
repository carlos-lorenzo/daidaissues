import Link from "next/link";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { Card, Badge } from "@/components/ui/card";
import { ButtonLink } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/form";
import { WORKFLOW_STAGES, WORKFLOW_STAGE_LABELS, type WorkflowStage } from "@/lib/constants";

interface LogRow {
  id: string;
  board_name: string | null;
  symptom: string | null;
  workflow_stage: WorkflowStage;
  status: string;
  created_at: string;
}

async function getLogs(q?: string, workflowStage?: string) {
  try {
    const supabase = createServiceRoleClient();
    let query = supabase.from("logs").select("*").order("created_at", { ascending: false });
    if (workflowStage) query = query.eq("workflow_stage", workflowStage);
    if (q) query = query.or(`board_name.ilike.%${q}%,symptom.ilike.%${q}%,root_cause.ilike.%${q}%`);
    const { data } = await query;
    return (data ?? []) as LogRow[];
  } catch {
    return [];
  }
}

export default async function LogsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; workflow_stage?: string }>;
}) {
  const { q, workflow_stage } = await searchParams;
  const logs = await getLogs(q, workflow_stage);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-foreground">Registros</h1>
          <p className="mt-1 text-sm text-foreground-muted">Historial de depuración registrado por el equipo.</p>
        </div>
        <ButtonLink href="/logs/new">Nuevo registro</ButtonLink>
      </div>

      <form className="flex flex-wrap gap-3">
        <Input name="q" defaultValue={q} placeholder="Buscar por placa, síntoma o causa..." className="max-w-xs" />
        <Select name="workflow_stage" defaultValue={workflow_stage ?? ""} className="w-auto">
          <option value="">Todas las etapas</option>
          {WORKFLOW_STAGES.map((stage) => (
            <option key={stage} value={stage}>
              {WORKFLOW_STAGE_LABELS[stage]}
            </option>
          ))}
        </Select>
        <button type="submit" className="rounded-md border border-border-strong px-3 py-2 text-sm text-foreground-muted hover:border-accent hover:text-foreground">
          Filtrar
        </button>
      </form>

      {logs.length === 0 ? (
        <Card>
          <p className="text-sm text-foreground-muted">No se encontraron registros con estos filtros.</p>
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
                  <div className="flex shrink-0 items-center gap-2">
                    {log.status === "draft" && <Badge tone="warning">Borrador</Badge>}
                    <Badge tone="accent">{WORKFLOW_STAGE_LABELS[log.workflow_stage]}</Badge>
                  </div>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
