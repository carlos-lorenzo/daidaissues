import { createServiceRoleClient } from "@/lib/supabase/server";
import { QuickLogForm } from "@/components/quick-log-form";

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

export default async function NewLogPage() {
  const projects = await getProjects();

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-foreground">Nuevo registro</h1>
        <p className="mt-1 text-sm text-foreground-muted">
          Registra un problema, su causa y la solución. Puedes escribirlo o grabar una nota de voz.
        </p>
      </div>
      <QuickLogForm projects={projects} />
    </div>
  );
}
