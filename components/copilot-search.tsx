"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Loader2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/form";
import { Markdown } from "@/components/markdown";

interface ProjectOption {
  id: string;
  name: string;
}

interface Source {
  sourceType: "log" | "project_document_chunk";
  sourceId: string;
  projectId: string | null;
  similarity: number;
  preview: string;
}

const EXAMPLES = [
  "¿Por qué se cae el bus SPI al activar el motor?",
  "El riel de 3.3V baja de forma intermitente, ¿qué reviso primero?",
  "Ruido en la señal ECG durante pruebas standalone",
];

export function CopilotSearch({ projects }: { projects: ProjectOption[] }) {
  const [query, setQuery] = useState("");
  const [projectId, setProjectId] = useState("");
  const [answer, setAnswer] = useState("");
  const [sources, setSources] = useState<Source[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function runQuery(q: string) {
    if (!q.trim() || loading) return;
    setLoading(true);
    setError(null);
    setAnswer("");
    setSources([]);

    try {
      const res = await fetch("/api/copilot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: q, project_id: projectId || null }),
      });

      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "No se pudo consultar al copilot.");
      }

      const sourcesHeader = res.headers.get("X-Copilot-Sources");
      if (sourcesHeader) {
        try {
          setSources(JSON.parse(decodeURIComponent(sourcesHeader)));
        } catch {
          /* ignore malformed header */
        }
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let acc = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += decoder.decode(value, { stream: true });
        setAnswer(acc);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado.");
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    runQuery(query);
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="flex gap-2">
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Describe el problema que estás teniendo..."
            className="flex-1"
          />
          <Select value={projectId} onChange={(e) => setProjectId(e.target.value)} className="w-48">
            <option value="">Todos los proyectos</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
          <Button type="submit" disabled={loading}>
            {loading ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
            Preguntar
          </Button>
        </div>

        {!answer && !loading && (
          <div className="flex flex-wrap gap-2">
            {EXAMPLES.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => {
                  setQuery(ex);
                  runQuery(ex);
                }}
                className="rounded-full border border-border px-3 py-1 text-xs text-foreground-muted transition hover:border-accent hover:text-foreground"
              >
                {ex}
              </button>
            ))}
          </div>
        )}
      </form>

      {error && <p className="text-sm text-danger">{error}</p>}

      {(answer || loading) && (
        <Card className="space-y-4">
          <p className="text-xs uppercase tracking-wide text-foreground-muted">Diagnóstico del copilot</p>
          {answer ? (
            <Markdown>{answer}</Markdown>
          ) : (
            <p className="text-sm text-foreground-muted">Pensando...</p>
          )}
          {loading && <span className="ml-1 inline-block animate-pulse text-accent">▍</span>}
        </Card>
      )}

      {sources.length > 0 && (
        <div>
          <p className="mb-2 text-xs uppercase tracking-wide text-foreground-muted">Casos relacionados</p>
          <div className="space-y-2">
            {sources.map((s, i) => (
              <Link
                key={`${s.sourceType}-${s.sourceId}`}
                href={s.sourceType === "log" ? `/logs/${s.sourceId}` : `/projects/${s.projectId}`}
              >
                <Card className="transition hover:border-accent/50">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-xs text-foreground-muted">
                      [{i + 1}] {s.sourceType === "log" ? "Registro" : "Documento de proyecto"} · similitud{" "}
                      {s.similarity}
                    </p>
                  </div>
                  <p className="mt-1 truncate text-sm text-foreground">{s.preview}</p>
                </Card>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
