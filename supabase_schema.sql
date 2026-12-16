-- Run this once in Supabase -> SQL Editor to enable persistent listings across Render restarts
CREATE TABLE IF NOT EXISTS public.listings (
  id TEXT PRIMARY KEY,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Allow service-role full access (backend uses SUPABASE_SERVICE_ROLE_KEY)
ALTER TABLE public.listings ENABLE ROW LEVEL SECURITY;

-- Also create a PUBLIC Storage bucket named: property-media
-- (Supabase Dashboard -> Storage -> New bucket -> Name: property-media -> Public bucket: ON)
