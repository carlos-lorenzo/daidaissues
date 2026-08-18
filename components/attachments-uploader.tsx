"use client";

import { useRef, useState } from "react";
import { FileText, Image as ImageIcon, Paperclip, Trash2, Upload } from "lucide-react";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/form";
import type { AttachmentKind } from "@/lib/constants";

export interface AttachmentDTO {
  id: string;
  storage_path: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  kind: AttachmentKind;
  url?: string | null;
}

interface AttachmentsUploaderProps {
  scopeType: "log" | "project";
  scopeId: string;
  initialAttachments?: AttachmentDTO[];
}

function inferKind(mimeType: string): AttachmentKind {
  if (mimeType.startsWith("image/")) return "photo";
  if (mimeType === "application/pdf") return "pdf";
  if (mimeType.startsWith("audio/")) return "audio";
  return "other";
}

function bucketForKindClient(kind: AttachmentKind): "voice-notes" | "lab-files" {
  return kind === "audio" ? "voice-notes" : "lab-files";
}

export function AttachmentsUploader({ scopeType, scopeId, initialAttachments = [] }: AttachmentsUploaderProps) {
  const [attachments, setAttachments] = useState<AttachmentDTO[]>(initialAttachments);
  const [pendingKind, setPendingKind] = useState<AttachmentKind>("photo");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setUploading(true);
    setError(null);

    try {
      const supabase = createBrowserSupabaseClient();

      for (const file of Array.from(files)) {
        const kind = pendingKind === "photo" ? inferKind(file.type) : pendingKind;
        const bucket = bucketForKindClient(kind);

        const signRes = await fetch("/api/storage/sign-upload", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ bucket, fileName: file.name, scopeType, scopeId }),
        });
        if (!signRes.ok) throw new Error("No se pudo preparar la subida.");
        const { path, token } = await signRes.json();

        const { error: uploadError } = await supabase.storage.from(bucket).uploadToSignedUrl(path, token, file);
        if (uploadError) throw new Error(uploadError.message);

        const attachRes = await fetch("/api/attachments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            [scopeType === "log" ? "logId" : "projectId"]: scopeId,
            storagePath: path,
            fileName: file.name,
            mimeType: file.type || "application/octet-stream",
            sizeBytes: file.size,
            kind,
          }),
        });
        if (!attachRes.ok) throw new Error("No se pudo registrar el adjunto.");
        const { attachment } = await attachRes.json();
        setAttachments((prev) => [...prev, attachment]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al subir el archivo.");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function handleDelete(id: string) {
    setAttachments((prev) => prev.filter((a) => a.id !== id));
    await fetch(`/api/attachments/${id}`, { method: "DELETE" }).catch(() => {});
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Select
          value={pendingKind}
          onChange={(e) => setPendingKind(e.target.value as AttachmentKind)}
          className="w-auto"
        >
          <option value="photo">Foto</option>
          <option value="pdf">PDF</option>
          <option value="schematic">Esquemático</option>
          <option value="other">Otro</option>
        </Select>
        <Button type="button" variant="secondary" disabled={uploading} onClick={() => inputRef.current?.click()}>
          <Upload size={14} /> {uploading ? "Subiendo..." : "Adjuntar archivo"}
        </Button>
        <input
          ref={inputRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />
      </div>

      {error && <p className="text-xs text-danger">{error}</p>}

      {attachments.length > 0 && (
        <ul className="space-y-1.5">
          {attachments.map((a) => (
            <li
              key={a.id}
              className="flex items-center justify-between gap-2 rounded-md border border-border bg-background px-3 py-2 text-sm"
            >
              <a
                href={a.url ?? undefined}
                target="_blank"
                rel="noreferrer"
                className="flex min-w-0 items-center gap-2 truncate text-foreground hover:text-accent"
              >
                {a.mime_type.startsWith("image/") ? (
                  <ImageIcon size={14} className="shrink-0" />
                ) : a.mime_type === "application/pdf" ? (
                  <FileText size={14} className="shrink-0" />
                ) : (
                  <Paperclip size={14} className="shrink-0" />
                )}
                <span className="truncate">{a.file_name}</span>
              </a>
              <button
                type="button"
                onClick={() => handleDelete(a.id)}
                className="shrink-0 text-foreground-subtle hover:text-danger"
              >
                <Trash2 size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
