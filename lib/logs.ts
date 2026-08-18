import { WORKFLOW_STAGE_LABELS, type WorkflowStage } from "@/lib/constants";

interface LogEmbeddingSource {
  board_name: string | null;
  workflow_stage: WorkflowStage;
  symptom: string | null;
  root_cause: string | null;
  solution: string | null;
  raw_text: string;
}

/** The exact text embedded for a log — concatenated structured fields + raw note, so RAG search matches on both. */
export function buildLogEmbeddingSourceText(log: LogEmbeddingSource): string {
  return [
    log.board_name ? `Placa/Proyecto: ${log.board_name}` : null,
    `Etapa: ${WORKFLOW_STAGE_LABELS[log.workflow_stage]}`,
    log.symptom ? `Síntoma: ${log.symptom}` : null,
    log.root_cause ? `Causa raíz: ${log.root_cause}` : null,
    log.solution ? `Solución: ${log.solution}` : null,
    `Nota original: ${log.raw_text}`,
  ]
    .filter(Boolean)
    .join("\n");
}
