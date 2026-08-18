import Link from "next/link";
import { FileText, Mic, Search, FolderKanban } from "lucide-react";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { Card, Badge } from "@/components/ui/card";
import { ButtonLink } from "@/components/ui/button";
import { WORKFLOW_STAGE_LABELS, type WorkflowStage } from "@/lib/constants";

// Always fetch fresh data from Supabase — this page has no static content worth caching.
export const dynamic = "force-dynamic";

interface RecentLog {
  id: string;
  board_name: string | null;
  symptom: string | null;
  workflow_stage: WorkflowStage;
  created_at: string;
}

async function getDashboardData() {
  try {
    const supabase = createServiceRoleClient();
    const [logsCount, projectsCount, recentLogs] = await Promise.all([
      supabase.from("logs").select("id", { count: "exact", head: true }),
      supabase.from("projects").select("id", { count: "exact", head: true }),
      supabase
        .from("logs")
        .select("id, board_name, symptom, workflow_stage, created_at")
        .order("created_at", { ascending: false })
        .limit(5),
    ]);

    return {
      ok: true as const,
      logsCount: logsCount.count ?? 0,
      projectsCount: projectsCount.count ?? 0,
      recentLogs: (recentLogs.data ?? []) as RecentLog[],
    };
  } catch {
    return { ok: false as const, logsCount: 0, projectsCount: 0, recentLogs: [] as RecentLog[] };
  }
}

export default async function DashboardPage() {
  const data = await getDashboardData();

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-xl font-semibold text-foreground">Inicio</h1>
        <p className="mt-1 text-sm text-foreground-muted">
          Bienvenido al copilot de laboratorio. Registra lo que aprendas y no dejes que se pierda.
        </p>
      </div>

      {!data.ok && (
        <Card className="border-warning/40 bg-warning/5">
          <p className="text-sm text-foreground">
            No se pudo conectar a Supabase. Revisa las variables de entorno y sigue{" "}
            <code className="rounded bg-background px-1 py-0.5 font-mono text-xs">SUPABASE_SETUP.md</code>.
          </p>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <ButtonLink href="/logs/new" variant="primary" className="justify-start px-4 py-4">
          <FileText size={16} /> Nuevo registro
        </ButtonLink>
        <ButtonLink href="/search" variant="secondary" className="justify-start px-4 py-4">
          <Search size={16} /> Preguntar al copilot
        </ButtonLink>
        <ButtonLink href="/projects" variant="secondary" className="justify-start px-4 py-4">
          <FolderKanban size={16} /> Ver proyectos
        </ButtonLink>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card>
          <p className="text-xs uppercase tracking-wide text-foreground-muted">Registros totales</p>
          <p className="mt-1 text-2xl font-semibold text-foreground">{data.logsCount}</p>
        </Card>
        <Card>
          <p className="text-xs uppercase tracking-wide text-foreground-muted">Proyectos activos</p>
          <p className="mt-1 text-2xl font-semibold text-foreground">{data.projectsCount}</p>
        </Card>
      </div>

      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-foreground">Últimos registros</h2>
          <Link href="/logs" className="text-xs text-accent hover:underline">
            Ver todos
          </Link>
        </div>

        {data.recentLogs.length === 0 ? (
          <Card>
            <p className="flex items-center gap-2 text-sm text-foreground-muted">
              <Mic size={14} /> Aún no hay registros. Registra el primero desde &ldquo;Nuevo registro&rdquo;.
            </p>
          </Card>
        ) : (
          <div className="space-y-2">
            {data.recentLogs.map((log) => (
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
                    <Badge tone="accent">{WORKFLOW_STAGE_LABELS[log.workflow_stage]}</Badge>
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
