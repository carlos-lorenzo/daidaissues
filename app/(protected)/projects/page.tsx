import Link from "next/link";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { Card } from "@/components/ui/card";
import { ButtonLink } from "@/components/ui/button";

export const dynamic = "force-dynamic";

interface ProjectRow {
  id: string;
  name: string;
  description: string | null;
}

async function getProjects(): Promise<ProjectRow[]> {
  try {
    const supabase = createServiceRoleClient();
    const { data } = await supabase.from("projects").select("*").order("name", { ascending: true });
    return data ?? [];
  } catch {
    return [];
  }
}

export default async function ProjectsPage() {
  const projects = await getProjects();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-foreground">Proyectos</h1>
          <p className="mt-1 text-sm text-foreground-muted">
            Perfiles de placas/proyectos con su documentación, pinouts y esquemáticos.
          </p>
        </div>
        <ButtonLink href="/projects/new">Nuevo proyecto</ButtonLink>
      </div>

      {projects.length === 0 ? (
        <Card>
          <p className="text-sm text-foreground-muted">Aún no hay proyectos. Crea el primero.</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {projects.map((project) => (
            <Link key={project.id} href={`/projects/${project.id}`}>
              <Card className="h-full transition hover:border-accent/50">
                <p className="text-sm font-medium text-foreground">{project.name}</p>
                <p className="mt-1 line-clamp-2 text-xs text-foreground-muted">
                  {project.description || "Sin descripción."}
                </p>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
