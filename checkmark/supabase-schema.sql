-- ============================================
-- CHECKMARK — Full Database Schema
-- Run this in Supabase SQL Editor
-- ============================================

-- ── Migration: UI Preferences (run once) ──
-- ALTER TABLE users ADD COLUMN IF NOT EXISTS ui_preferences JSONB DEFAULT '{}'::jsonb;

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- TABLE: companies
-- ============================================
CREATE TABLE IF NOT EXISTS companies (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  industry TEXT NOT NULL DEFAULT 'Construction & Civil Works',
  employee_count INTEGER DEFAULT 1,
  site_count INTEGER DEFAULT 1,
  language TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('he', 'en')),
  owner_id UUID,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- TABLE: users (extends Supabase auth.users)
-- ============================================
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'worker' CHECK (role IN ('owner', 'senior_manager', 'field_manager', 'worker')),
  department TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  manager_id UUID REFERENCES users(id) ON DELETE SET NULL,
  language TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('he', 'en')),
  completion_rate INTEGER DEFAULT 0 CHECK (completion_rate BETWEEN 0 AND 100),
  performance_score INTEGER DEFAULT 0 CHECK (performance_score BETWEEN 0 AND 100),
  flagged_for_bonus BOOLEAN DEFAULT FALSE,
  last_active TIMESTAMPTZ DEFAULT NOW(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- TABLE: tasks
-- ============================================
CREATE TABLE IF NOT EXISTS tasks (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  status INTEGER NOT NULL DEFAULT 3 CHECK (status IN (1, 2, 3)),
  assignee_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  manager_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  days_open INTEGER DEFAULT 0,
  checklist_type TEXT NOT NULL DEFAULT 'daily' CHECK (checklist_type IN ('daily', 'weekly', 'monthly', 'quarterly')),
  department TEXT NOT NULL DEFAULT '',
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- TABLE: checklist_items
-- ============================================
CREATE TABLE IF NOT EXISTS checklist_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  status INTEGER NOT NULL DEFAULT 3 CHECK (status IN (1, 2, 3)),
  type TEXT NOT NULL DEFAULT 'daily' CHECK (type IN ('daily', 'weekly', 'monthly', 'quarterly')),
  assigned_to UUID REFERENCES users(id) ON DELETE SET NULL,
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  industry TEXT NOT NULL DEFAULT 'Construction & Civil Works',
  order_index INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- TABLE: notifications
-- ============================================
CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  read BOOLEAN DEFAULT FALSE,
  task_id UUID REFERENCES tasks(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- TABLE: morning_alerts
-- ============================================
CREATE TABLE IF NOT EXISTS morning_alerts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  sent_at TIMESTAMPTZ DEFAULT NOW(),
  alert_date DATE DEFAULT CURRENT_DATE,
  recipient_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  open_task_count INTEGER DEFAULT 0
);

-- ============================================
-- FUNCTION: auto-update days_open on tasks
-- ============================================
CREATE OR REPLACE FUNCTION update_days_open()
RETURNS void AS $$
BEGIN
  UPDATE tasks
  SET days_open = EXTRACT(DAY FROM NOW() - created_at)::INTEGER
  WHERE status != 1;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- FUNCTION: auto-update updated_at
-- ============================================
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tasks_updated_at
  BEFORE UPDATE ON tasks
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============================================
-- FUNCTION: handle new auth user signup
-- ============================================
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO users (id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    COALESCE(NEW.raw_user_meta_data->>'role', 'owner')
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- ============================================
-- ROW LEVEL SECURITY
-- ============================================
ALTER TABLE companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE checklist_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE morning_alerts ENABLE ROW LEVEL SECURITY;

-- Users: can read own company's users
CREATE POLICY "users_read_same_company" ON users
  FOR SELECT USING (
    company_id = (SELECT company_id FROM users WHERE id = auth.uid())
  );

CREATE POLICY "users_update_own" ON users
  FOR UPDATE USING (id = auth.uid());

-- Companies: members can read their own company
CREATE POLICY "companies_read_own" ON companies
  FOR SELECT USING (
    id = (SELECT company_id FROM users WHERE id = auth.uid())
  );

CREATE POLICY "companies_insert_owner" ON companies
  FOR INSERT WITH CHECK (true);

CREATE POLICY "companies_update_owner" ON companies
  FOR UPDATE USING (
    owner_id = auth.uid()
  );

-- Tasks: company members can read, owners/managers can write
CREATE POLICY "tasks_read_company" ON tasks
  FOR SELECT USING (
    company_id = (SELECT company_id FROM users WHERE id = auth.uid())
  );

CREATE POLICY "tasks_insert_manager" ON tasks
  FOR INSERT WITH CHECK (
    company_id = (SELECT company_id FROM users WHERE id = auth.uid())
  );

CREATE POLICY "tasks_update_company" ON tasks
  FOR UPDATE USING (
    company_id = (SELECT company_id FROM users WHERE id = auth.uid())
  );

-- Checklist items: company members can read/write
CREATE POLICY "checklist_read_company" ON checklist_items
  FOR SELECT USING (
    company_id = (SELECT company_id FROM users WHERE id = auth.uid())
  );

CREATE POLICY "checklist_write_company" ON checklist_items
  FOR ALL USING (
    company_id = (SELECT company_id FROM users WHERE id = auth.uid())
  );

-- Notifications: users see only their own
CREATE POLICY "notifications_own" ON notifications
  FOR ALL USING (user_id = auth.uid());

-- ============================================
-- INDEXES for performance
-- ============================================
CREATE INDEX IF NOT EXISTS idx_tasks_company ON tasks(company_id);
CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
CREATE INDEX IF NOT EXISTS idx_tasks_assignee ON tasks(assignee_id);
CREATE INDEX IF NOT EXISTS idx_users_company ON users(company_id);
CREATE INDEX IF NOT EXISTS idx_users_manager ON users(manager_id);
CREATE INDEX IF NOT EXISTS idx_checklist_company_type ON checklist_items(company_id, type);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, read);
