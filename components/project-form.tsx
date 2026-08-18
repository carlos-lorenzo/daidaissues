"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/form";

interface ProjectFormProps {
  projectId?: string;
  initial?: { name: string; description: string | null };
}

export function ProjectForm({ projectId, initial }: ProjectFormProps) {
  const router = useRouter();
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit() {
    if (!name.trim()) {
      setError("El nombre es obligatorio.");
      return;
    }
    setSaving(true);
    setError(null);

    try {
      const isEdit = Boolean(projectId);
      const res = await fetch(isEdit ? `/api/projects/${projectId}` : "/api/projects", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, description: description || null }),
      });
      if (!res.ok) throw new Error("No se pudo guardar el proyecto.");
      const { project } = await res.json();
      router.push(`/projects/${project.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado.");
      setSaving(false);
    }
  }

  return (
    <Card className="space-y-4">
      <div>
        <Label htmlFor="name">Nombre del proyecto</Label>
        <Input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="p. ej. Mano Protésica V3" />
      </div>
      <div>
        <Label htmlFor="description">Descripción</Label>
        <Textarea
          id="description"
          value={description ?? ""}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Contexto general del proyecto, objetivos, hardware principal..."
        />
      </div>
      {error && <p className="text-sm text-danger">{error}</p>}
      <Button type="button" onClick={handleSubmit} disabled={saving}>
        {saving ? <Loader2 size={16} className="animate-spin" /> : null}
        {projectId ? "Guardar cambios" : "Crear proyecto"}
      </Button>
    </Card>
  );
}
