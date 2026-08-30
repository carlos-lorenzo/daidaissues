import { z } from "zod";
import { WORKFLOW_STAGES, ATTACHMENT_KINDS, DOCUMENT_TYPES } from "@/lib/constants";

/** Structured fields an LLM extracts from a raw log's text/transcript. */
export const structuredLogFieldsSchema = z.object({
  board_name: z
    .string()
    .nullable()
    .describe("Project or board name mentioned in the text, e.g. 'ECG Shield V2'. Null if not mentioned."),
  workflow_stage: z.enum(WORKFLOW_STAGES).describe("Which phase of hardware development this describes."),
  symptom: z.string().nullable().describe("The observed problem/symptom, in Spanish."),
  root_cause: z.string().nullable().describe("The identified root cause, in Spanish. Null if not yet known."),
  solution: z.string().nullable().describe("The fix/solution applied, in Spanish. Null if not yet resolved."),
});

export type StructuredLogFields = z.infer<typeof structuredLogFieldsSchema>;

export const createLogSchema = z.object({
  project_id: z.string().uuid().nullable().optional(),
  board_name: z.string().trim().max(200).nullable().optional(),
  workflow_stage: z.enum(WORKFLOW_STAGES),
  symptom: z.string().trim().max(4000).nullable().optional(),
  root_cause: z.string().trim().max(4000).nullable().optional(),
  solution: z.string().trim().max(4000).nullable().optional(),
  raw_text: z.string().trim().min(1).max(20000),
  input_mode: z.enum(["text", "voice"]),
  transcript_confidence: z.number().min(0).max(1).nullable().optional(),
  author_name: z.string().trim().max(120).nullable().optional(),
});

export const updateLogSchema = createLogSchema.partial().extend({
  status: z.enum(["draft", "structured", "reviewed", "published"]).optional(),
});

export const createProjectSchema = z.object({
  name: z.string().trim().min(1).max(200),
  description: z.string().trim().max(4000).nullable().optional(),
});

export const updateProjectSchema = createProjectSchema.partial();

export const createDocumentSchema = z.object({
  project_id: z.string().uuid(),
  title: z.string().trim().min(1).max(200),
  doc_type: z.enum(DOCUMENT_TYPES),
  storage_path: z.string().trim().nullable().optional(),
  raw_text: z.string().trim().max(200000).nullable().optional(),
});

export const attachmentKindSchema = z.enum(ATTACHMENT_KINDS);

export const signUploadRequestSchema = z.object({
  bucket: z.enum(["voice-notes", "lab-files"]),
  fileName: z.string().trim().min(1).max(255),
  scopeType: z.enum(["log", "project"]),
  scopeId: z.string().uuid(),
});

export const createAttachmentSchema = z.object({
  logId: z.string().uuid().nullable().optional(),
  projectId: z.string().uuid().nullable().optional(),
  storagePath: z.string().trim().min(1),
  fileName: z.string().trim().min(1).max(255),
  mimeType: z.string().trim().min(1).max(150),
  sizeBytes: z.number().int().nonnegative(),
  kind: attachmentKindSchema,
});

export const copilotQuerySchema = z.object({
  query: z.string().trim().min(1).max(2000),
  project_id: z.string().uuid().nullable().optional(),
});

export const linkSharepointFolderSchema = z.object({
  shareUrl: z.string().trim().min(1).max(2000),
});
