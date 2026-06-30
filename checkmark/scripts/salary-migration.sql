-- ═══════════════════════════════════════════════════════
--  Checkmark — Salary & Hours Migration
--  Run this in your Supabase SQL editor (Settings → SQL Editor)
-- ═══════════════════════════════════════════════════════

-- 1. Worker pay rates (one row per worker per company)
CREATE TABLE IF NOT EXISTS worker_rates (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id           uuid NOT NULL,
  user_id              uuid NOT NULL,
  pay_type             text NOT NULL DEFAULT 'hourly',   -- 'hourly' | 'salary'
  hourly_rate          numeric(10,2) NOT NULL DEFAULT 0,
  monthly_salary       numeric(10,2) NOT NULL DEFAULT 0,
  overtime_multiplier  numeric(4,2)  NOT NULL DEFAULT 1.5,
  created_at           timestamptz   NOT NULL DEFAULT now(),
  updated_at           timestamptz   NOT NULL DEFAULT now(),
  UNIQUE(company_id, user_id)
);

ALTER TABLE worker_rates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "worker_rates_select" ON worker_rates;
CREATE POLICY "worker_rates_select" ON worker_rates FOR SELECT USING (
  auth.uid() = user_id
  OR EXISTS (
    SELECT 1 FROM users u
    WHERE u.id = auth.uid()
      AND u.company_id = worker_rates.company_id
      AND u.role IN ('manager','senior_manager','ceo','owner')
  )
);

DROP POLICY IF EXISTS "worker_rates_write" ON worker_rates;
CREATE POLICY "worker_rates_write" ON worker_rates FOR ALL USING (
  EXISTS (
    SELECT 1 FROM users u
    WHERE u.id = auth.uid()
      AND u.company_id = worker_rates.company_id
      AND u.role IN ('manager','senior_manager','ceo','owner')
  )
);

-- 2. Time entries (individual hour logs)
CREATE TABLE IF NOT EXISTS time_entries (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id        uuid NOT NULL,
  user_id           uuid NOT NULL,
  date              date NOT NULL,
  hours             numeric(5,2) NOT NULL CHECK (hours > 0 AND hours <= 24),
  description       text,
  task_id           uuid,  -- optional link to a task
  status            text NOT NULL DEFAULT 'submitted',  -- 'submitted' | 'approved' | 'rejected'
  rejection_reason  text,
  approved_by       uuid,
  approved_at       timestamptz,
  created_at        timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE time_entries ENABLE ROW LEVEL SECURITY;

-- All company members can read entries
DROP POLICY IF EXISTS "time_entries_select" ON time_entries;
CREATE POLICY "time_entries_select" ON time_entries FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM users u
    WHERE u.id = auth.uid() AND u.company_id = time_entries.company_id
  )
);

-- Workers insert their own entries
DROP POLICY IF EXISTS "time_entries_insert" ON time_entries;
CREATE POLICY "time_entries_insert" ON time_entries FOR INSERT WITH CHECK (
  auth.uid() = user_id
  AND EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.company_id = time_entries.company_id)
);

-- Workers update their own submitted entries; managers can update any
DROP POLICY IF EXISTS "time_entries_update" ON time_entries;
CREATE POLICY "time_entries_update" ON time_entries FOR UPDATE USING (
  (auth.uid() = user_id AND status = 'submitted')
  OR EXISTS (
    SELECT 1 FROM users u
    WHERE u.id = auth.uid()
      AND u.company_id = time_entries.company_id
      AND u.role IN ('manager','senior_manager','ceo','owner')
  )
);

-- Workers delete their own submitted entries
DROP POLICY IF EXISTS "time_entries_delete" ON time_entries;
CREATE POLICY "time_entries_delete" ON time_entries FOR DELETE USING (
  auth.uid() = user_id AND status = 'submitted'
);

-- Optional: index for common queries
CREATE INDEX IF NOT EXISTS time_entries_company_date_idx ON time_entries(company_id, date);
CREATE INDEX IF NOT EXISTS time_entries_user_idx ON time_entries(user_id);
