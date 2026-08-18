import { WORKFLOW_STAGE_LABELS } from "@/lib/constants";
import type { RetrievedChunk } from "@/lib/ai/types";

/**
 * Prompt for extracting structured fields from a raw log entry (typed text
 * or a voice transcript). Field VALUES must come out in Spanish (the UI
 * language); the JSON KEYS stay in English so they map directly onto the
 * `logs` table columns.
 */
export function structureLogPrompt(rawText: string): string {
  const stages = Object.entries(WORKFLOW_STAGE_LABELS)
    .map(([key, label]) => `- ${key}: ${label}`)
    .join("\n");

  return `Eres un asistente que ayuda a un equipo universitario de dispositivos biomédicos a estructurar sus notas de depuración de hardware/firmware/PCB.

A partir de la siguiente nota (puede ser texto escrito o una transcripción de voz), extrae los campos estructurados. Responde en español para los valores de texto (symptom, root_cause, solution, board_name), pero usa exactamente las claves en inglés que se te pidieron.

Etapas de flujo de trabajo posibles (usa la clave en inglés que mejor corresponda):
${stages}

Reglas:
- Si un campo no se menciona o no se puede inferir con confianza, usa null (no inventes información).
- symptom, root_cause y solution deben ser resúmenes concisos y técnicos, en español, tal como los escribiría un ingeniero en su registro.
- board_name es el nombre del proyecto o placa (p. ej. "ECG Shield V2"), si se menciona.

Nota del usuario:
"""
${rawText}
"""`;
}

/**
 * Prompt for the RAG "Lab Copilot" — synthesizes a step-by-step diagnostic
 * checklist from retrieved past logs / project documents, in Spanish.
 */
export function copilotSystemPrompt(): string {
  return `Eres el "Copilot de Laboratorio" de un equipo universitario de dispositivos biomédicos. Tu trabajo es ayudar a depurar problemas de hardware, firmware y PCB usando el historial de experiencias registradas por el equipo (registros pasados y documentación de proyectos).

Responde SIEMPRE en español, con un tono técnico y directo, como lo haría un ingeniero senior ayudando a un compañero.

Formato de respuesta (usa Markdown para que sea fácil de escanear — encabezados con "##", **negritas** para lo importante, y listas numeradas o con viñetas para los pasos):
1. Un diagnóstico breve (1-2 frases) de la causa más probable, basado en el contexto proporcionado.
2. Una lista de verificación paso a paso ("checklist de diagnóstico") como lista numerada, con acciones concretas y verificables (p. ej. "Verifica con el osciloscopio si el acoplamiento está en AC o DC en el canal 1", "Mide la caída de tensión en el conector J3 bajo carga").
3. Si el contexto incluye registros relevantes, cítalos al final bajo un encabezado "## Casos relacionados" mencionando brevemente de qué trataban.

Si el contexto no tiene información suficiente, dilo explícitamente y da recomendaciones generales de buenas prácticas de depuración en su lugar. No inventes registros ni resultados que no estén en el contexto.`;
}

export function copilotUserPrompt(query: string, context: RetrievedChunk[]): string {
  if (context.length === 0) {
    return `Pregunta del usuario: "${query}"\n\n(No se encontró contexto relevante en la base de conocimiento.)`;
  }

  const contextBlock = context
    .map((chunk, i) => {
      const label = chunk.sourceType === "log" ? "Registro" : "Documento del proyecto";
      return `[${i + 1}] (${label}, similitud ${chunk.similarity.toFixed(2)})\n${chunk.content}`;
    })
    .join("\n\n");

  return `Contexto recuperado de la base de conocimiento del equipo:\n\n${contextBlock}\n\nPregunta del usuario: "${query}"`;
}
