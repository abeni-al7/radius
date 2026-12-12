-- Run once as the Neon project owner (docs/adr/0006). The API's role,
-- radius_api, has read_write access to tables in public and cannot run DDL.
create table if not exists rd_reviews (
  id text primary key,
  doc jsonb not null,
  delete_hash bytea not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index if not exists rd_reviews_expires on rd_reviews (expires_at);
