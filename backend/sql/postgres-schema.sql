-- PostgreSQL reference schema for DentaSync Amethyst Administrative Suite
-- Mirrors the SQLite schema used in development (backend/src/db/schema.js)

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  phone TEXT,
  role TEXT NOT NULL CHECK (role IN ('administrator','dentist','staff','patient')),
  operational_role TEXT,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','operational','suspended','rejected','archived')),
  system_id TEXT UNIQUE,
  avatar_initials TEXT,
  verified BOOLEAN DEFAULT FALSE,
  last_login TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  archived_at TIMESTAMPTZ,
  archived_by UUID
);

CREATE TABLE IF NOT EXISTS patients (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES users(id),
  patient_code TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  age INTEGER,
  sex TEXT,
  address TEXT,
  last_treatment TEXT,
  record_status TEXT DEFAULT 'active' CHECK (record_status IN ('active','archived')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  archived_at TIMESTAMPTZ,
  archived_by UUID
);

CREATE TABLE IF NOT EXISTS ai_settings (
  id UUID PRIMARY KEY,
  setting_key TEXT UNIQUE NOT NULL,
  setting_name TEXT NOT NULL,
  description TEXT,
  enabled BOOLEAN DEFAULT FALSE,
  config_json JSONB DEFAULT '{}',
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  updated_by UUID
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY,
  timestamp TIMESTAMPTZ DEFAULT NOW(),
  user_id UUID,
  user_name TEXT,
  role TEXT,
  action TEXT NOT NULL,
  target TEXT,
  ip_address TEXT,
  session_id TEXT,
  result TEXT DEFAULT 'success' CHECK (result IN ('success','warning','failed','blocked')),
  details TEXT
);
