"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Link2, RefreshCw, Unlink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/form";

interface SharepointPanelProps {
  projectId: string;
  driveId?: string | null;
  folderItemId?: string | null;
  folderName?: string | null;
  lastSyncedAt?: string | null;
}

interface SyncResult {
  added: number;
  updated: number;
  removed: number;
  unchanged: number;
  errors: string[];
  syncedAt: string;
}

export function ProjectSharepointPanel({
  projectId,
  driveId,
  folderItemId,
  folderName,
  lastSyncedAt,
}: SharepointPanelProps) {
  const router = useRouter();
  const [shareUrl, setShareUrl] = useState("");
  const [linking, setLinking] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [syncResult, setSyncResult] = useState<SyncResult | null>(null);
  const [showUnlinkConfirm, setShowUnlinkConfirm] = useState(false);

  const isLinked = !!folderItemId && !!driveId;

  async function handleLink() {
    if (!shareUrl.trim()) {
      setError("Pega un enlace de compartir de SharePoint.");
      return;
    }

    setLinking(true);
    setError(null);
    setSyncResult(null);

    try {
      const res = await fetch(`/api/projects/${projectId}/sharepoint`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shareUrl }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "No se pudo vincular la carpeta.");
      }

      setShareUrl("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado.");
    } finally {
      setLinking(false);
    }
  }

  async function handleSync() {
    setSyncing(true);
    setError(null);

    try {
      const res = await fetch(`/api/projects/${projectId}/sharepoint/sync`, {
        method: "POST",
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Falló la sincronización.");
      }

      const result = await res.json() as SyncResult;
      setSyncResult(result);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado.");
    } finally {
      setSyncing(false);
    }
  }

  async function handleUnlink() {
    try {
      const res = await fetch(`/api/projects/${projectId}/sharepoint`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "No se pudo desvincular la carpeta.");
      }

      setShowUnlinkConfirm(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado.");
    }
  }

  return (
    <Card className="space-y-3">
      {!isLinked ? (
        <>
          <div>
            <Label htmlFor="sharepoint_url">Enlace de la carpeta de SharePoint</Label>
            <Input
              id="sharepoint_url"
              type="url"
              value={shareUrl}
              onChange={(e) => setShareUrl(e.target.value)}
              placeholder="Pega aquí un enlace de compartir de la carpeta..."
            />
            <p className="mt-1 text-xs text-foreground-muted">
              Click derecho en la carpeta de SharePoint &rarr; &quot;Copiar enlace de compartir&quot; &rarr; pégalo aquí.
            </p>
          </div>

          {error && <p className="text-sm text-danger">{error}</p>}

          <Button
            type="button"
            onClick={handleLink}
            disabled={linking || !shareUrl.trim()}
          >
            {linking ? <Loader2 size={16} className="animate-spin" /> : <Link2 size={16} />}
            Vincular carpeta
          </Button>
        </>
      ) : (
        <>
          {/* Folder linked: show status and sync options */}
          <div className="space-y-2 rounded-md border border-border-strong bg-background px-3 py-2">
            <p className="text-sm font-medium text-foreground">
              📁 {folderName || "Carpeta vinculada"}
            </p>
            <p className="text-xs text-foreground-muted">
              {lastSyncedAt
                ? `Última sincronización: ${new Date(lastSyncedAt).toLocaleString("es-ES")}`
                : "Aún no se ha sincronizado"}
            </p>
          </div>

          {/* Sync result summary */}
          {syncResult && (
            <div className="rounded-md border border-border-strong bg-background px-3 py-2 text-xs text-foreground-muted">
              <p>
                ✓ Nuevos: {syncResult.added} | Actualizados: {syncResult.updated} | Eliminados:{" "}
                {syncResult.removed} | Sin cambios: {syncResult.unchanged}
              </p>
              {syncResult.errors.length > 0 && (
                <details className="mt-1">
                  <summary className="cursor-pointer text-xs text-danger hover:underline">
                    {syncResult.errors.length} errores
                  </summary>
                  <ul className="mt-1 space-y-0.5 pl-4">
                    {syncResult.errors.map((err, i) => (
                      <li key={i} className="text-xs text-danger">
                        • {err}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          )}

          {error && <p className="text-sm text-danger">{error}</p>}

          <Button
            type="button"
            onClick={handleSync}
            disabled={syncing}
          >
            {syncing ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />}
            Sincronizar ahora
          </Button>

          {/* Unlink actions */}
          {!showUnlinkConfirm ? (
            <Button
              type="button"
              variant="ghost"
              onClick={() => setShowUnlinkConfirm(true)}
            >
              <Unlink size={16} /> Desvincular
            </Button>
          ) : (
            <div className="space-y-2 rounded-md border border-border-strong bg-danger/10 px-3 py-2">
              <p className="text-xs text-foreground-muted">
                ¿Desvincular esta carpeta? Los documentos sincronizados no se borrarán, pero no se actualizarán automáticamente.
              </p>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setShowUnlinkConfirm(false)}
                >
                  Cancelar
                </Button>
                <Button
                  type="button"
                  onClick={handleUnlink}
                  className="bg-danger text-danger-foreground hover:bg-danger/90"
                >
                  Desvincular
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </Card>
  );
}
