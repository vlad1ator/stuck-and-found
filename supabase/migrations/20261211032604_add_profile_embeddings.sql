-- pgvector for gte-small embeddings (384 dimensions).
create extension if not exists vector with schema extensions;

alter table public.profiles
  add column building_embedding extensions.vector(384),
  add column needs_embedding extensions.vector(384),
  add column help_embedding extensions.vector(384);
