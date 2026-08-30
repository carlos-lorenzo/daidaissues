# SharePoint Integration Implementation Summary

## What was implemented

A complete SharePoint folder linking and document synchronization system for project documents. This allows each project to source its datasheets, manuals, pinouts, and schematics from a linked SharePoint folder instead of manually uploading PDFs into Supabase Storage.

### Key features:
1. **Link SharePoint folders** — paste a folder sharing link to connect a project to SharePoint storage
2. **Manual sync button** — click "Sync Now" to list PDFs from the folder and reconcile them
3. **Automatic extraction & embedding** — newly synced PDFs have their text extracted and embedded for RAG/copilot retrieval (exact same flow as manual uploads)
4. **Source tracking** — documents are labeled as `manual` (user-uploaded) or `sharepoint` (from sync) in the database
5. **Graceful handling** — errors during sync are collected and displayed; missing files are removed; duplicate syncs are no-ops

## Files created

### Database migrations
- **`supabase/migrations/0003_sharepoint_documents.sql`** — Adds SharePoint linking columns to `projects` and source/item-tracking columns to `project_documents`, plus a unique index for reconciliation

### Library code (Microsoft Graph integration)
- **`lib/microsoft/graph-auth.ts`** — Client-credentials token acquisition for Microsoft Graph (hand-rolled, no MSAL dependency)
- **`lib/microsoft/graph.ts`** — Graph API client for resolving sharing links, listing folder children, and getting download URLs

### API routes
- **`app/api/projects/[id]/sharepoint/route.ts`** — POST to link a folder, DELETE to unlink
- **`app/api/projects/[id]/sharepoint/sync/route.ts`** — POST to trigger a manual sync (reconciliation logic, text extraction, chunking, embedding)

### UI components
- **`components/project-sharepoint-panel.tsx`** — New client component for link/unlink/sync UI
- **`components/project-document-uploader.tsx`** — Adapted to conditionally hide manual upload form when SharePoint is linked, show source badges, and open links

### Configuration & documentation
- **`.env.local.example`** — Added `AZURE_TENANT_ID`, `AZURE_CLIENT_ID`, `AZURE_CLIENT_SECRET`
- **`SHAREPOINT_SETUP.md`** — Step-by-step Azure AD app registration and setup instructions
- **`lib/validation/schemas.ts`** — Added `linkSharepointFolderSchema` for request validation

### Modified files
- **`app/(protected)/projects/[id]/page.tsx`** — Wired SharePoint panel, resolves download URLs for SharePoint-sourced docs, passes flags to child components

## Architecture notes

### Authentication
- Uses **app-only client-credentials flow** to Microsoft Graph — one shared Azure AD app registration for the whole app
- No per-user Microsoft login needed; fits existing team-password-only auth model
- Requires a one-time Azure Portal setup (register app, grant admin consent) + optional one-time Graph call if using `Sites.Selected` permissions

### Storage
- **Binary files stay in SharePoint** — app never downloads/stores them in Supabase
- **Metadata, extracted text, chunks, embeddings stay in Supabase Postgres** — fully source-agnostic from the RAG retrieval layer's perspective (`lib/rag/retrieve.ts` unchanged)
- Sync downloads bytes transiently, extracts text, then discards the bytes

### Reconciliation
- Uses SharePoint item ID (`id`) + `eTag` as the diff key
- **New/changed files** (no matching row, or eTag differs) → download, extract, chunk, embed
- **Removed files** (row exists but item not in listing) → delete (cascades to chunks/embeddings)
- **Unchanged files** (same eTag) → skip (no re-processing cost)
- Per-file failures are caught and collected; sync continues with remaining files

### Database constraints
- Partial unique index on `project_documents (project_id, sharepoint_item_id)` ensures one row per SharePoint item per project
- `source` column (check constraint: `manual` or `sharepoint`) discriminates document origin
- All SharePoint columns nullable; existing manual-upload rows unchanged (`source='manual'` by default)

## Testing checklist (from plan)

1. ✅ Build & lint pass
2. ⏳ Register Azure AD app + configure `.env.local` with credentials
3. ⏳ Paste a SharePoint folder link into a project → confirm it links (folder name shown)
4. ⏳ Add a PDF to that SharePoint folder, click "Sync Now" → confirm new `project_documents` row appears with extracted text
5. ⏳ Verify `document_chunks` + `embeddings` rows exist for that document in Supabase
6. ⏳ Edit/replace the PDF in SharePoint, re-sync → confirm row updates (old chunks replaced, not duplicated)
7. ⏳ Remove PDF from SharePoint, re-sync → confirm row + chunks/embeddings deleted
8. ⏳ Ask copilot a question answerable only from that synced PDF → confirm retrieval works
9. ⏳ Verify existing projects with no linked folder show original manual-upload UI unchanged

## Limitations & future improvements

### Out of scope (by design)
- Automatic/scheduled sync — only manual button
- Per-user delegated Microsoft login — shared app-only identity only
- Non-PDF file types (Word, PowerPoint) — filtered out at sync time; would need new extractors
- Folder browser UI — user pastes sharing links directly
- Edit doc_type post-sync — defaults to `"other"`, user can edit in UI later (not implemented yet)

### Open enhancements
- Webhook/Graph subscriptions for automatic sync on file changes
- Per-document doc_type inference from filename (e.g. "datasheet" if filename contains "datasheet")
- UI to edit document metadata (type, title) after sync
- Support for older Office document formats with text extraction

## Deployment notes

1. **Database migration**: Run `supabase/migrations/0003_sharepoint_documents.sql` against the Supabase Postgres instance
2. **Environment variables**: Fill in `AZURE_TENANT_ID`, `AZURE_CLIENT_ID`, `AZURE_CLIENT_SECRET` in `.env.local` (see `SHAREPOINT_SETUP.md`)
3. **Azure AD setup**: Follow `SHAREPOINT_SETUP.md` steps 1–5 manually in Azure Portal
4. **Restart dev server**: `npm run dev` (picks up new env vars)

## Code quality

- ✅ Builds without errors
- ✅ Lints without errors/warnings
- ✅ Follows existing codebase conventions (Spanish UI strings, Next.js App Router, server-only lib code)
- ✅ Reuses existing helpers: `extractPdfText()`, `chunkText()`, `upsertEmbeddings()`, service-role Supabase client
- ✅ No new heavyweight dependencies (`@azure/msal-node` avoided; uses plain fetch for token acquisition)
- ✅ Error handling: no unhandled promises, per-file sync failures don't abort whole operation
- ✅ Type-safe: TypeScript strict mode, zod validation on API inputs

## Next steps

1. **Deploy the migration** to Supabase
2. **Set up Azure AD** per `SHAREPOINT_SETUP.md`
3. **Test end-to-end** following the checklist above
4. **Optionally enhance** with webhook sync, doc_type inference, or edit UI later
