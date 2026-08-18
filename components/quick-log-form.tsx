"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/form";
import { VoiceRecorder } from "@/components/voice-recorder";
import { AttachmentsUploader } from "@/components/attachments-uploader";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { WORKFLOW_STAGES, WORKFLOW_STAGE_LABELS, type WorkflowStage } from "@/lib/constants";

interface ProjectOption {
  id: string;
  name: string;
}

interface StructuredFields {
  board_name: string | null;
  workflow_stage: WorkflowStage;
  symptom: string | null;
  root_cause: string | null;
  solution: string | null;
}

const emptyFields: StructuredFields = {
  board_name: null,
  workflow_stage: "other",
  symptom: null,
  root_cause: null,
  solution: null,
};

async function uploadAudioAttachment(logId: string, blob: Blob, mimeType: string) {
  const supabase = createBrowserSupabaseClient();
  const fileName = `nota-de-voz.${mimeType.includes("webm") ? "webm" : "m4a"}`;

  const signRes = await fetch("/api/storage/sign-upload", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ bucket: "voice-notes", fileName, scopeType: "log", scopeId: logId }),
  });
  if (!signRes.ok) return;
  const { path, token } = await signRes.json();

  const { error } = await supabase.storage.from("voice-notes").uploadToSignedUrl(path, token, blob);
  if (error) return;

  await fetch("/api/attachments", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      logId,
      storagePath: path,
      fileName,
      mimeType,
      sizeBytes: blob.size,
      kind: "audio",
    }),
  }).catch(() => {});
}

export function QuickLogForm({ projects }: { projects: ProjectOption[] }) {
  const router = useRouter();
  const [rawText, setRawText] = useState("");
  const [inputMode, setInputMode] = useState<"text" | "voice">("text");
  const [audio, setAudio] = useState<{ blob: Blob; mimeType: string } | null>(null);
  const [transcribing, setTranscribing] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [phase, setPhase] = useState<"input" | "review">("input");
  const [logId, setLogId] = useState<string | null>(null);
  const [projectId, setProjectId] = useState<string>("");
  const [fields, setFields] = useState<StructuredFields>(emptyFields);
  const [confidence, setConfidence] = useState<number | undefined>();

  async function handleRecorded(blob: Blob, mimeType: string) {
    setInputMode("voice");
    setAudio({ blob, mimeType });
    setTranscribing(true);
    setError(null);

    try {
      const form = new FormData();
      form.append("audio", blob, `note.${mimeType.includes("webm") ? "webm" : "m4a"}`);
      const res = await fetch("/api/transcribe", { method: "POST", body: form });
      if (!res.ok) throw new Error("No se pudo transcribir el audio.");
      const data = await res.json();
      setRawText(data.text);
      setConfidence(data.confidence);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al transcribir.");
    } finally {
      setTranscribing(false);
    }
  }

  async function handleAnalyze() {
    if (!rawText.trim()) {
      setError("Escribe o graba una nota primero.");
      return;
    }
    setAnalyzing(true);
    setError(null);

    try {
      const structureRes = await fetch("/api/structure", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ raw_text: rawText }),
      });
      if (!structureRes.ok) throw new Error("No se pudo analizar la nota con la IA.");
      const { fields: structured } = await structureRes.json();
      setFields(structured);

      const createRes = await fetch("/api/logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          project_id: projectId || null,
          raw_text: rawText,
          input_mode: inputMode,
          transcript_confidence: confidence ?? null,
          ...structured,
        }),
      });
      if (!createRes.ok) throw new Error("No se pudo guardar el borrador del registro.");
      const { log } = await createRes.json();
      setLogId(log.id);

      if (audio) {
        void uploadAudioAttachment(log.id, audio.blob, audio.mimeType);
      }

      setPhase("review");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado.");
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleSave() {
    if (!logId) return;
    setSaving(true);
    setError(null);

    try {
      const res = await fetch(`/api/logs/${logId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ project_id: projectId || null, raw_text: rawText, ...fields, status: "reviewed" }),
      });
      if (!res.ok) throw new Error("No se pudo guardar el registro.");
      router.push(`/logs/${logId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado.");
      setSaving(false);
    }
  }

  if (phase === "review") {
    return (
      <div className="space-y-6">
        <Card className="border-accent/30 bg-accent/5">
          <p className="flex items-center gap-2 text-sm text-foreground">
            <Sparkles size={14} className="text-accent" /> La IA extrajo estos campos. Revísalos y corrígelos antes de
            guardar.
          </p>
        </Card>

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
            <Input
              id="board_name"
              value={fields.board_name ?? ""}
              onChange={(e) => setFields((f) => ({ ...f, board_name: e.target.value }))}
              placeholder="p. ej. ECG Shield V2"
            />
          </div>

          <div>
            <Label htmlFor="workflow_stage">Etapa del flujo de trabajo</Label>
            <Select
              id="workflow_stage"
              value={fields.workflow_stage}
              onChange={(e) => setFields((f) => ({ ...f, workflow_stage: e.target.value as WorkflowStage }))}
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
            <Textarea
              id="symptom"
              value={fields.symptom ?? ""}
              onChange={(e) => setFields((f) => ({ ...f, symptom: e.target.value }))}
            />
          </div>

          <div>
            <Label htmlFor="root_cause">Causa raíz</Label>
            <Textarea
              id="root_cause"
              value={fields.root_cause ?? ""}
              onChange={(e) => setFields((f) => ({ ...f, root_cause: e.target.value }))}
            />
          </div>

          <div>
            <Label htmlFor="solution">Solución</Label>
            <Textarea
              id="solution"
              value={fields.solution ?? ""}
              onChange={(e) => setFields((f) => ({ ...f, solution: e.target.value }))}
            />
          </div>

          <div>
            <Label htmlFor="raw_text">Nota original</Label>
            <Textarea id="raw_text" value={rawText} onChange={(e) => setRawText(e.target.value)} />
          </div>
        </Card>

        <Card>
          <p className="mb-3 text-xs uppercase tracking-wide text-foreground-muted">Adjuntos</p>
          {logId && <AttachmentsUploader scopeType="log" scopeId={logId} />}
        </Card>

        {error && <p className="text-sm text-danger">{error}</p>}

        <Button type="button" onClick={handleSave} disabled={saving}>
          {saving ? <Loader2 size={16} className="animate-spin" /> : null}
          Guardar registro
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Card className="space-y-4">
        <div className="flex items-center gap-2">
          <VoiceRecorder onRecorded={handleRecorded} disabled={transcribing} />
          {transcribing && (
            <span className="flex items-center gap-1.5 text-xs text-foreground-muted">
              <Loader2 size={12} className="animate-spin" /> Transcribiendo...
            </span>
          )}
        </div>

        <div>
          <Label htmlFor="raw_text_input">O escribe tu nota</Label>
          <Textarea
            id="raw_text_input"
            className="min-h-[160px]"
            value={rawText}
            onChange={(e) => {
              setRawText(e.target.value);
              if (inputMode !== "text" && !audio) setInputMode("text");
            }}
            placeholder="p. ej. El riel de 3.3V cae intermitentemente al activar el motor. Encontré un mal contacto en el porta-baterías..."
          />
        </div>
      </Card>

      {error && <p className="text-sm text-danger">{error}</p>}

      <Button type="button" onClick={handleAnalyze} disabled={analyzing || transcribing}>
        {analyzing ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
        Analizar con IA
      </Button>
    </div>
  );
}
