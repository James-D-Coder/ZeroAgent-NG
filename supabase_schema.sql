-- Run this in Supabase -> SQL Editor to enable persistent listings, seller accounts & anti-fraud blacklists
CREATE TABLE IF NOT EXISTS public.listings (
  id TEXT PRIMARY KEY,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.sellers (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.blacklist_registry (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  value_hash TEXT NOT NULL,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.fraud_evidence_logs (
  id TEXT PRIMARY KEY,
  listing_id TEXT NOT NULL,
  seller_id TEXT NOT NULL,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Backend uses SUPABASE_SERVICE_ROLE_KEY (Secret key) to access all tables securely
ALTER TABLE public.listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sellers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blacklist_registry ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fraud_evidence_logs ENABLE ROW LEVEL SECURITY;

-- Also create a PUBLIC Storage bucket named: property-media
-- (Supabase Dashboard -> Storage -> New bucket -> Name: property-media -> Public bucket: ON)
