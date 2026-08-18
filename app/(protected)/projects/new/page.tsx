import { ProjectForm } from "@/components/project-form";

export default function NewProjectPage() {
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-foreground">Nuevo proyecto</h1>
        <p className="mt-1 text-sm text-foreground-muted">
          Crea un perfil para agrupar registros, documentación y esquemáticos.
        </p>
      </div>
      <ProjectForm />
    </div>
  );
}
