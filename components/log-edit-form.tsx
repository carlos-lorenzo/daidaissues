"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/form";
import { AttachmentsUploader, type AttachmentDTO } from "@/components/attachments-uploader";
import { WORKFLOW_STAGES, WORKFLOW_STAGE_LABELS, type WorkflowStage } from "@/lib/constants";

interface ProjectOption {
  id: string;
  name: string;
}

interface LogEditFormProps {
  logId: string;
  projects: ProjectOption[];
  initial: {
    project_id: string | null;
    board_name: string | null;
    workflow_stage: WorkflowStage;
    symptom: string | null;
    root_cause: string | null;
    solution: string | null;
    raw_text: string;
  };
  attachments: AttachmentDTO[];
}

export function LogEditForm({ logId, projects, initial, attachments }: LogEditFormProps) {
  const router = useRouter();
  const [projectId, setProjectId] = useState(initial.project_id ?? "");
  const [boardName, setBoardName] = useState(initial.board_name ?? "");
  const [workflowStage, setWorkflowStage] = useState<WorkflowStage>(initial.workflow_stage);
  const [symptom, setSymptom] = useState(initial.symptom ?? "");
  const [rootCause, setRootCause] = useState(initial.root_cause ?? "");
  const [solution, setSolution] = useState(initial.solution ?? "");
  const [rawText, setRawText] = useState(initial.raw_text);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave() {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/logs/${logId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          project_id: projectId || null,
          board_name: boardName || null,
          workflow_stage: workflowStage,
          symptom: symptom || null,
          root_cause: rootCause || null,
          solution: solution || null,
          raw_text: rawText,
          status: "reviewed",
        }),
      });
      if (!res.ok) throw new Error("No se pudo guardar el registro.");
      router.push(`/logs/${logId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado.");
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <Card className="space-y-4">
        <div>
          <Label htmlFor="project">Proyecto</Label>
          <Select id="project" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
            <option value="">Sin proyecto asociado</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <Label htmlFor="board_name">Placa / Nombre del proyecto</Label>
          <Input id="board_name" value={boardName} onChange={(e) => setBoardName(e.target.value)} />
        </div>

        <div>
          <Label htmlFor="workflow_stage">Etapa del flujo de trabajo</Label>
          <Select
            id="workflow_stage"
            value={workflowStage}
            onChange={(e) => setWorkflowStage(e.target.value as WorkflowStage)}
          >
            {WORKFLOW_STAGES.map((stage) => (
              <option key={stage} value={stage}>
                {WORKFLOW_STAGE_LABELS[stage]}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <Label htmlFor="symptom">Síntoma</Label>
          <Textarea id="symptom" value={symptom} onChange={(e) => setSymptom(e.target.value)} />
        </div>

        <div>
          <Label htmlFor="root_cause">Causa raíz</Label>
          <Textarea id="root_cause" value={rootCause} onChange={(e) => setRootCause(e.target.value)} />
        </div>

        <div>
          <Label htmlFor="solution">Solución</Label>
          <Textarea id="solution" value={solution} onChange={(e) => setSolution(e.target.value)} />
        </div>

        <div>
          <Label htmlFor="raw_text">Nota original</Label>
          <Textarea id="raw_text" value={rawText} onChange={(e) => setRawText(e.target.value)} />
        </div>
      </Card>

      <Card>
        <p className="mb-3 text-xs uppercase tracking-wide text-foreground-muted">Adjuntos</p>
        <AttachmentsUploader scopeType="log" scopeId={logId} initialAttachments={attachments} />
      </Card>

      {error && <p className="text-sm text-danger">{error}</p>}

      <Button type="button" onClick={handleSave} disabled={saving}>
        {saving ? <Loader2 size={16} className="animate-spin" /> : null}
        Guardar cambios
      </Button>
    </div>
  );
}
