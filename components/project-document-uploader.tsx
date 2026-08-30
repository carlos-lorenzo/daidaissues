"use client";

import { useRef, useState } from "react";
import { FileText, FolderOpen, Loader2, Save, Trash2, X } from "lucide-react";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/form";
import { DOCUMENT_TYPES, DOCUMENT_TYPE_LABELS, type DocumentType } from "@/lib/constants";

interface DocumentDTO {
  id: string;
  title: string;
  doc_type: DocumentType;
  storage_path: string | null;
  raw_text: string | null;
  source?: "manual" | "sharepoint";
  sharepoint_web_url?: string | null;
}

export function ProjectDocumentUploader({
  projectId,
  initialDocuments = [],
  sharepointLinked = false,
  documentUrls = {},
}: {
  projectId: string;
  initialDocuments?: DocumentDTO[];
  sharepointLinked?: boolean;
  documentUrls?: Record<string, string>;
}) {
  const [documents, setDocuments] = useState(initialDocuments);
  const [mode, setMode] = useState<"file" | "text">("file");
  const [title, setTitle] = useState("");
  const [docType, setDocType] = useState<DocumentType>("datasheet");
  const [pastedText, setPastedText] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const canSave = title.trim().length > 0 && (mode === "file" ? selectedFile !== null : pastedText.trim().length > 0);

  function handleFilePicked(files: FileList | null) {
    setSelectedFile(files?.[0] ?? null);
  }

  function clearSelectedFile() {
    setSelectedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function handleSubmit() {
    if (!title.trim()) {
      setError("El título es obligatorio.");
      return;
    }
    if (mode === "file" && !selectedFile) {
      setError("Selecciona un archivo primero.");
      return;
    }
    if (mode === "text" && !pastedText.trim()) {
      setError("Pega el contenido del documento.");
      return;
    }

    setSaving(true);
    setError(null);

    try {
      let storagePath: string | null = null;

      if (mode === "file" && selectedFile) {
        const supabase = createBrowserSupabaseClient();
        const signRes = await fetch("/api/storage/sign-upload", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            bucket: "lab-files",
            fileName: selectedFile.name,
            scopeType: "project",
            scopeId: projectId,
          }),
        });
        if (!signRes.ok) throw new Error("No se pudo preparar la subida.");
        const { path, token } = await signRes.json();

        const { error: uploadError } = await supabase.storage
          .from("lab-files")
          .uploadToSignedUrl(path, token, selectedFile);
        if (uploadError) throw new Error(uploadError.message);
        storagePath = path;
      }

      const res = await fetch(`/api/projects/${projectId}/documents`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          doc_type: docType,
          storage_path: storagePath,
          raw_text: mode === "text" ? pastedText : null,
        }),
      });
      if (!res.ok) throw new Error("No se pudo guardar el documento.");
      const { document } = await res.json();

      setDocuments((prev) => [document, ...prev]);
      setTitle("");
      setPastedText("");
      clearSelectedFile();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(docId: string) {
    setDocuments((prev) => prev.filter((d) => d.id !== docId));
    await fetch(`/api/projects/${projectId}/documents/${docId}`, { method: "DELETE" }).catch(() => {});
  }

  return (
    <div className="space-y-4">
      {/* Only show manual upload form if no SharePoint folder is linked */}
      {!sharepointLinked && (
        <Card className="space-y-3">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setMode("file")}
            className={`rounded-md px-2.5 py-1 text-xs ${mode === "file" ? "bg-accent text-accent-foreground" : "text-foreground-muted"}`}
          >
            Subir archivo (PDF)
          </button>
          <button
            type="button"
            onClick={() => setMode("text")}
            className={`rounded-md px-2.5 py-1 text-xs ${mode === "text" ? "bg-accent text-accent-foreground" : "text-foreground-muted"}`}
          >
            Pegar texto
          </button>
        </div>

        <div>
          <Label htmlFor="doc_title">Título</Label>
          <Input id="doc_title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="p. ej. Pinout ESP32-S3" />
        </div>

        <div>
          <Label htmlFor="doc_type">Tipo</Label>
          <Select id="doc_type" value={docType} onChange={(e) => setDocType(e.target.value as DocumentType)}>
            {DOCUMENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {DOCUMENT_TYPE_LABELS[t]}
              </option>
            ))}
          </Select>
        </div>

        {mode === "file" ? (
          <div>
            <Label>Archivo (PDF, PNG, esquemático de EasyEDA...)</Label>

            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              onChange={(e) => handleFilePicked(e.target.files)}
            />

            {selectedFile ? (
              <div className="flex items-center justify-between gap-2 rounded-md border border-border-strong bg-background px-3 py-2 text-sm">
                <span className="flex min-w-0 items-center gap-2 truncate text-foreground">
                  <FileText size={14} className="shrink-0 text-foreground-muted" />
                  {selectedFile.name}
                </span>
                <button
                  type="button"
                  onClick={clearSelectedFile}
                  className="shrink-0 text-foreground-subtle hover:text-danger"
                  aria-label="Quitar archivo seleccionado"
                >
                  <X size={14} />
                </button>
              </div>
            ) : (
              <Button type="button" variant="secondary" onClick={() => fileInputRef.current?.click()}>
                <FolderOpen size={16} /> Seleccionar archivo...
              </Button>
            )}

            <p className="mt-1 text-xs text-foreground-subtle">
              Si es un PDF, el texto se extrae automáticamente para alimentar al copilot.
            </p>
          </div>
        ) : (
          <div>
            <Label htmlFor="doc_text">Texto</Label>
            <Textarea
              id="doc_text"
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
              className="min-h-[120px]"
              placeholder="Pega aquí el contenido (pinout, notas, especificaciones...)"
            />
          </div>
        )}

        {error && <p className="text-sm text-danger">{error}</p>}

        <Button type="button" onClick={handleSubmit} disabled={saving || !canSave}>
          {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
          Guardar documento
        </Button>
      </Card>
      )}

      {sharepointLinked && (
        <p className="text-xs text-foreground-muted italic">
          📁 Esta carpeta está vinculada a SharePoint. Los documentos se sincronizan desde allí. Usa el botón &quot;Sincronizar ahora&quot; para actualizar la lista.
        </p>
      )}

      {documents.length > 0 && (
        <ul className="space-y-1.5">
          {documents.map((doc) => {
            const isSharepoint = doc.source === "sharepoint";
            const downloadUrl = documentUrls[doc.id];
            return (
              <li
                key={doc.id}
                className="flex items-center justify-between gap-2 rounded-md border border-border bg-background px-3 py-2 text-sm"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <FileText size={14} className="shrink-0 text-foreground-muted" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-foreground">{doc.title}</p>
                      {isSharepoint && (
                        <span className="shrink-0 rounded-full bg-accent/20 px-1.5 py-0.5 text-xs font-medium text-accent">
                          📁
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-foreground-muted">{DOCUMENT_TYPE_LABELS[doc.doc_type]}</p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {isSharepoint && downloadUrl && (
                    <a
                      href={downloadUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-foreground-subtle hover:text-accent"
                      aria-label={`Abrir ${doc.title} en SharePoint`}
                      title="Abrir en SharePoint"
                    >
                      <FolderOpen size={14} />
                    </a>
                  )}
                  {!isSharepoint && (
                    <button
                      type="button"
                      onClick={() => handleDelete(doc.id)}
                      className="text-foreground-subtle hover:text-danger"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
