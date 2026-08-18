-- Adds 'schematic' and 'verification_document' to project_documents.doc_type.
-- Run this in the Supabase SQL editor if 0001_init.sql already ran against
-- your project (it's additive, existing rows/values are unaffected).

alter table project_documents drop constraint if exists project_documents_doc_type_check;

alter table project_documents add constraint project_documents_doc_type_check
  check (doc_type in (
    'pinout',
    'datasheet',
    'manual',
    'note',
    'schematic',
    'schematic_description',
    'verification_document',
    'other'
  ));
