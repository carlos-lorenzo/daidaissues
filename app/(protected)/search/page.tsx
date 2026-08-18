import { createServiceRoleClient } from "@/lib/supabase/server";
import { CopilotSearch } from "@/components/copilot-search";

export const dynamic = "force-dynamic";

async function getProjects() {
  try {
    const supabase = createServiceRoleClient();
    const { data } = await supabase.from("projects").select("id, name").order("name", { ascending: true });
    return data ?? [];
  } catch {
    return [];
  }
}

export default async function SearchPage() {
  const projects = await getProjects();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-foreground">Copilot de laboratorio</h1>
        <p className="mt-1 text-sm text-foreground-muted">
          Pregunta en lenguaje natural sobre un problema de hardware, firmware o PCB. El copilot busca en los
          registros y documentos del equipo y responde con un checklist de diagnóstico.
        </p>
      </div>
      <CopilotSearch projects={projects} />
    </div>
  );
}
