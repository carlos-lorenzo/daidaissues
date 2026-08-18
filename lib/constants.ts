/** Workflow stages, matching the `workflow_stage` Postgres enum (supabase/migrations/0001_init.sql). */
export const WORKFLOW_STAGES = [
  "schematic",
  "pcb_layout",
  "standalone_test",
  "integration",
  "system_test",
  "field_deployment",
  "firmware_software",
  "other",
] as const;

export type WorkflowStage = (typeof WORKFLOW_STAGES)[number];

/** Spanish labels shown in the UI for each workflow stage. */
export const WORKFLOW_STAGE_LABELS: Record<WorkflowStage, string> = {
  schematic: "Esquemático",
  pcb_layout: "Diseño de PCB",
  standalone_test: "Prueba independiente",
  integration: "Integración",
  system_test: "Prueba de sistema",
  field_deployment: "Despliegue en campo",
  firmware_software: "Firmware/Software",
  other: "Otro",
};

export const ATTACHMENT_KINDS = ["photo", "pdf", "schematic", "audio", "other"] as const;
export type AttachmentKind = (typeof ATTACHMENT_KINDS)[number];

/** Voice recordings live in a separate bucket (kept for audit trail); everything else shares one. */
export function bucketForKind(kind: AttachmentKind): "voice-notes" | "lab-files" {
  return kind === "audio" ? "voice-notes" : "lab-files";
}

export const DOCUMENT_TYPES = [
  "pinout",
  "datasheet",
  "manual",
  "note",
  "schematic",
  "schematic_description",
  "verification_document",
  "other",
] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];

export const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  pinout: "Diagrama de pines",
  datasheet: "Hoja de datos",
  manual: "Manual",
  note: "Nota",
  schematic: "Esquemático",
  schematic_description: "Descripción de esquemático",
  verification_document: "Documento de verificación",
  other: "Otro",
};

export const LOG_STATUSES = ["draft", "structured", "reviewed", "published"] as const;
export type LogStatus = (typeof LOG_STATUSES)[number];
