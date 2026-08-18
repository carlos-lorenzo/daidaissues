# Banco de Experiencia de Hardware & Copiloto de Laboratorio

Herramienta interna para que un equipo universitario de dispositivos biomédicos registre sus experiencias de depuración de hardware/firmware/PCB y las consulte después mediante búsqueda semántica (RAG) con IA — para no perder ese conocimiento cada vez que se gradúa alguien del equipo.

La interfaz está en español; el código está en inglés.

## Stack

- **Next.js (App Router) + TypeScript + Tailwind CSS** — desplegado en Vercel.
- **Supabase** — Postgres, Storage y `pgvector` para embeddings.
- **Gemini** (`gemini-2.5-flash` + `text-embedding-004`) para estructurar texto, generar embeddings y sintetizar respuestas del copiloto RAG.
- **Groq** (`whisper-large-v3-turbo`) para transcribir notas de voz.
- **Acceso**: contraseña compartida del equipo (cookie de sesión firmada), sin cuentas de usuario individuales.

## Puesta en marcha

1. **Instala dependencias**: `npm install` (ya hecho si clonaste este repo con `node_modules`, si no ejecútalo).
2. **Configura Supabase**: sigue [`SUPABASE_SETUP.md`](./SUPABASE_SETUP.md) paso a paso (crear proyecto, correr la migración SQL, crear los buckets de Storage).
3. **Copia las variables de entorno**:
   ```bash
   cp .env.local.example .env.local
   ```
   Completa:
   - Las 3 variables de Supabase (ver `SUPABASE_SETUP.md`).
   - `TEAM_PASSWORD` — la contraseña compartida del equipo.
   - `SESSION_SECRET` — genera una con `openssl rand -base64 32`.
   - `GEMINI_API_KEY` — desde [Google AI Studio](https://aistudio.google.com/apikey) (tiene capa gratuita).
   - `GROQ_API_KEY` — desde [console.groq.com](https://console.groq.com/keys) (tiene capa gratuita).
4. **Corre el servidor de desarrollo**:
   ```bash
   npm run dev
   ```
   Abre [http://localhost:3000](http://localhost:3000), inicia sesión con `TEAM_PASSWORD`.

## Estructura del proyecto

```
proxy.ts                  # Puerta de acceso (contraseña compartida) — ver lib/auth/session.ts
app/
  login/                   # Página de acceso
  (protected)/             # Todo lo que requiere sesión: inicio, bitácoras, proyectos, copiloto
  api/                     # Route Handlers: auth, transcripción, estructuración, logs, proyectos, copiloto
lib/
  ai/                      # Abstracción de proveedores de IA (texto/embeddings: Gemini, transcripción: Groq)
  rag/                     # Chunking de documentos + recuperación por similitud (pgvector)
  supabase/                # Clientes de Supabase (service-role en servidor, anon en el navegador)
  auth/                    # Sesión JWT (jose)
  validation/              # Esquemas Zod compartidos
supabase/migrations/        # SQL de la base de datos
components/                # UI compartida (formularios, grabador de voz, subida de adjuntos, etc.)
```

## Cambiar de proveedor de IA

`lib/ai/config.ts` lee `AI_TEXT_PROVIDER`, `AI_EMBEDDING_PROVIDER` y `AI_TRANSCRIPTION_PROVIDER` de las variables de entorno. Para agregar otro proveedor, implementa la interfaz correspondiente en `lib/ai/types.ts` dentro de un nuevo archivo en `lib/ai/providers/` y regístralo en el `switch` de `config.ts`.

⚠️ Si cambias el modelo de embeddings (y por tanto su dimensión), debes re-generar los embeddings existentes: la columna `embedding` en Postgres está fijada a `vector(768)` (ver `supabase/migrations/0001_init.sql`).

## Comandos

- `npm run dev` — servidor de desarrollo.
- `npm run build` — build de producción.
- `npm run lint` — ESLint.

## Despliegue en Vercel

El repo ya tiene todo lo necesario a nivel de código (`engines.node` fijado a `>=22`, `unpdf` marcado como paquete externo en `next.config.ts` para que su resolución dinámica de `pdfjs-dist` sobreviva al empaquetado serverless, todas las rutas con datos dinámicos marcadas `force-dynamic`, `maxDuration` en las rutas de IA dentro de los límites de Hobby/Pro). Lo único que falta son pasos manuales en el dashboard de Vercel, que no se pueden hacer desde el repo:

1. **Importa el repositorio** en [vercel.com/new](https://vercel.com/new). Next.js se detecta automáticamente, no se necesita `vercel.json`.
2. **Configura las variables de entorno** (Project Settings → Environment Variables) con las mismas claves de `.env.local.example`, para los entornos Production/Preview/Development. Sin esto el build funciona (todas las páginas que leen Supabase tienen *fallback* si la conexión falla), pero la app no tendrá datos reales.
3. **Verifica la versión de Node** en Project Settings → General → Node.js Version: selecciona **22.x** (requerido por `@ai-sdk/google`; el campo `engines` del `package.json` ya lo declara, pero Vercel usa el selector del dashboard como fuente de verdad).
4. Completa primero `SUPABASE_SETUP.md` contra el proyecto de Supabase de producción antes del primer deploy real (o el Quick-Log/Copiloto fallarán silenciosamente a su estado vacío).

Nada de esto requiere un `vercel.json`: no hay cron jobs, rewrites ni configuración de runtime por ruta fuera de lo que ya está en el código.

## Notas de seguridad

- La contraseña compartida es una barrera ligera pensada para un equipo pequeño y confiable, no para datos altamente sensibles. Considera además la protección de despliegue de Vercel si el proyecto queda expuesto públicamente.
- No hay Row Level Security por usuario (no hay cuentas individuales): toda la autorización vive en la capa de Next.js. Las tablas tienen RLS activado por defecto-denegado como defensa en profundidad; el servidor usa siempre la `service_role` key.
- Los buckets de Storage son privados; todo acceso (subida y descarga) pasa por URLs firmadas de corta duración generadas por el servidor.
