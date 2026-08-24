-- ==============================================================================
-- THE SIGNAL ENGINE — ROW LEVEL SECURITY (RLS) POLICIES & SCHEMA
-- ==============================================================================

-- 1. Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. Create Leads Table
CREATE TABLE IF NOT EXISTS public.leads (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    full_name TEXT NOT NULL,
    email TEXT NOT NULL,
    company TEXT,
    team_size TEXT,
    budget TEXT,
    timeline TEXT,
    pain_point TEXT,
    qualification_score INT DEFAULT 0,
    qualification_tier TEXT DEFAULT 'COLD',
    validation_status JSONB DEFAULT '{}'::jsonb,
    crm_synced BOOLEAN DEFAULT FALSE,
    email_dispatched BOOLEAN DEFAULT FALSE,
    stripe_customer_id TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Create Audit Trail Table
CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    timestamp TIMESTAMPTZ DEFAULT NOW(),
    level TEXT NOT NULL,
    layer TEXT NOT NULL,
    action TEXT NOT NULL,
    details JSONB DEFAULT '{}'::jsonb,
    prev_hash TEXT,
    hash TEXT NOT NULL
);

-- 4. Enable Row Level Security (RLS)
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- 5. Define Least-Privilege Policies for Leads
-- Anon (Public Landing Page) can ONLY insert new leads with valid structure
CREATE POLICY "Anon can submit lead intake" 
ON public.leads 
FOR INSERT 
TO anon 
WITH CHECK (
    email IS NOT NULL AND 
    length(email) > 5 AND 
    full_name IS NOT NULL
);

-- Authenticated Admin / SDRs can view and update leads
CREATE POLICY "Authenticated staff can view leads" 
ON public.leads 
FOR SELECT 
TO authenticated 
USING (true);

CREATE POLICY "Authenticated staff can update lead status" 
ON public.leads 
FOR UPDATE 
TO authenticated 
USING (true);

-- 6. Define Policies for Audit Logs (Append-Only)
CREATE POLICY "Service Role can insert audit logs" 
ON public.audit_logs 
FOR INSERT 
TO service_role 
WITH CHECK (true);

CREATE POLICY "Authenticated staff can view audit logs" 
ON public.audit_logs 
FOR SELECT 
TO authenticated 
USING (true);

-- 7. Disallow Deletions on Audit Logs (Immutable Audit Trail)
CREATE POLICY "Disallow log deletions" 
ON public.audit_logs 
FOR DELETE 
TO public 
USING (false);
