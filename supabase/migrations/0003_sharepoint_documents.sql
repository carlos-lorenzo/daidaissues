-- Adds SharePoint folder linking and document sourcing to projects + project_documents.
-- Additive only — existing rows are unaffected. source column defaults to 'manual' for backward compat.

-- Allow projects to link to one SharePoint folder (one folder per project).
alter table projects
  add column sharepoint_site_id text,
  add column sharepoint_drive_id text,
  add column sharepoint_folder_item_id text,
  add column sharepoint_folder_name text,
  add column sharepoint_last_synced_at timestamptz;

-- Track the source of a project_document (manual upload vs. SharePoint-synced).
-- Also add SharePoint-specific metadata if sourced from SharePoint.
alter table project_documents
  add column source text not null default 'manual' check (source in ('manual', 'sharepoint')),
  add column sharepoint_drive_id text,
  add column sharepoint_item_id text,
  add column sharepoint_etag text,
  add column sharepoint_web_url text;

-- Unique index for reconciliation: one project_documents row per (project, SharePoint item).
-- Partial index (only non-null sharepoint_item_id) to avoid conflicts with manual uploads.
create unique index project_documents_sharepoint_item_idx
  on project_documents (project_id, sharepoint_item_id)
  where sharepoint_item_id is not null;
