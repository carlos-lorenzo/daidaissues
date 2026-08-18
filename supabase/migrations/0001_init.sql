-- Hardware Experience Bank & Lab Copilot — initial schema
-- Run this once in the Supabase SQL editor (or via `supabase db push`).

-- ============================================================
-- Extensions
-- ============================================================
create extension if not exists vector;
create extension if not exists pgcrypto; -- gen_random_uuid()

-- ============================================================
-- Enums
-- ============================================================
create type workflow_stage as enum (
  'schematic',
  'pcb_layout',
  'standalone_test',
  'integration',
  'system_test',
  'field_deployment',
  'firmware_software',
  'other'
);

-- ============================================================
-- Projects
-- ============================================================
create table projects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text unique not null,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================
-- Logs — the core "Quick-Log" entries
-- ============================================================
create table logs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references projects(id) on delete set null,
  board_name text,
  workflow_stage workflow_stage not null default 'other',
  symptom text,
  root_cause text,
  solution text,
  raw_text text not null,
  input_mode text not null check (input_mode in ('text', 'voice')),
  transcript_confidence real,
  status text not null default 'draft' check (status in ('draft', 'structured', 'reviewed', 'published')),
  author_name text,
  embedding_source_text text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index logs_project_id_idx on logs (project_id);
create index logs_status_idx on logs (status);

-- ============================================================
-- Attachments — photos / PDFs / schematics / audio, on a log or a project
-- ============================================================
create table attachments (
  id uuid primary key default gen_random_uuid(),
  log_id uuid references logs(id) on delete cascade,
  project_id uuid references projects(id) on delete cascade,
  storage_path text not null,
  file_name text not null,
  mime_type text not null,
  size_bytes bigint not null,
  kind text not null check (kind in ('photo', 'pdf', 'schematic', 'audio', 'other')),
  created_at timestamptz not null default now(),
  constraint attachments_one_parent check (
    (case when log_id is not null then 1 else 0 end) +
    (case when project_id is not null then 1 else 0 end) = 1
  )
);

create index attachments_log_id_idx on attachments (log_id);
create index attachments_project_id_idx on attachments (project_id);

-- ============================================================
-- Project documents meant to feed the RAG system (datasheets, pinouts, manuals, notes)
-- ============================================================
create table project_documents (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  title text not null,
  doc_type text not null check (doc_type in ('pinout', 'datasheet', 'manual', 'note', 'schematic_description', 'other')),
  storage_path text,
  raw_text text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index project_documents_project_id_idx on project_documents (project_id);

create table document_chunks (
  id uuid primary key default gen_random_uuid(),
  project_document_id uuid not null references project_documents(id) on delete cascade,
  chunk_index int not null,
  content text not null,
  token_count int,
  created_at timestamptz not null default now(),
  unique (project_document_id, chunk_index)
);

-- ============================================================
-- Embeddings — unified table for both logs and document chunks.
-- One retrieval path (single ORDER BY ... LIMIT k) for RAG search.
-- source_id is polymorphic (logs.id or document_chunks.id), so referential
-- integrity is enforced via triggers below instead of a real FK.
-- ============================================================
create table embeddings (
  id uuid primary key default gen_random_uuid(),
  source_type text not null check (source_type in ('log', 'project_document_chunk')),
  source_id uuid not null,
  project_id uuid references projects(id) on delete cascade,
  content text not null,
  embedding vector(768) not null,
  embedding_model text not null default 'text-embedding-004',
  created_at timestamptz not null default now(),
  unique (source_type, source_id)
);

create index embeddings_hnsw_idx on embeddings
  using hnsw (embedding vector_cosine_ops) with (m = 16, ef_construction = 64);
create index embeddings_project_filter_idx on embeddings (project_id, source_type);

create or replace function delete_orphan_embedding() returns trigger as $$
begin
  delete from embeddings where source_type = tg_argv[0] and source_id = old.id;
  return old;
end;
$$ language plpgsql;

create trigger logs_cleanup_embedding
  after delete on logs
  for each row execute function delete_orphan_embedding('log');

create trigger chunks_cleanup_embedding
  after delete on document_chunks
  for each row execute function delete_orphan_embedding('project_document_chunk');

-- ============================================================
-- Vector search RPC — keeps the similarity math server-side and parameterized.
-- ============================================================
create or replace function match_embeddings(
  query_embedding vector(768),
  match_count int default 8,
  filter_project_id uuid default null
) returns table (
  id uuid,
  source_type text,
  source_id uuid,
  project_id uuid,
  content text,
  similarity float
) language sql stable as $$
  select id, source_type, source_id, project_id, content,
         1 - (embedding <=> query_embedding) as similarity
  from embeddings
  where filter_project_id is null or project_id = filter_project_id
  order by embedding <=> query_embedding
  limit match_count;
$$;

-- ============================================================
-- Row Level Security — default-deny on every table, as defense-in-depth.
-- The app never uses the anon key for privileged reads/writes; all access
-- goes through the Next.js server layer using the service-role key, which
-- bypasses RLS. There are no per-user Supabase Auth sessions in this app.
-- ============================================================
alter table projects enable row level security;
alter table logs enable row level security;
alter table attachments enable row level security;
alter table project_documents enable row level security;
alter table document_chunks enable row level security;
alter table embeddings enable row level security;
-- No policies are created, so all access is denied by default for
-- non-service-role roles (anon/authenticated).

-- ============================================================
-- updated_at helpers
-- ============================================================
create or replace function set_updated_at() returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger projects_set_updated_at before update on projects
  for each row execute function set_updated_at();
create trigger logs_set_updated_at before update on logs
  for each row execute function set_updated_at();
create trigger project_documents_set_updated_at before update on project_documents
  for each row execute function set_updated_at();
