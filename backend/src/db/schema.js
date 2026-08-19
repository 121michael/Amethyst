const db = require('./connection');

function initializeSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      phone TEXT,
      role TEXT NOT NULL CHECK(role IN ('administrator','dentist','staff','patient')),
      operational_role TEXT,
      status TEXT NOT NULL DEFAULT 'pending'
        CHECK(status IN ('pending','operational','suspended','rejected','archived')),
      system_id TEXT UNIQUE,
      avatar_initials TEXT,
      verified INTEGER DEFAULT 0,
      last_login TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      archived_at TEXT,
      archived_by TEXT
    );

    CREATE TABLE IF NOT EXISTS patients (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id),
      patient_code TEXT UNIQUE NOT NULL,
      full_name TEXT NOT NULL,
      email TEXT,
      phone TEXT,
      age INTEGER,
      sex TEXT,
      address TEXT,
      last_treatment TEXT,
      record_status TEXT DEFAULT 'active'
        CHECK(record_status IN ('active','archived')),
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      archived_at TEXT,
      archived_by TEXT
    );

    CREATE TABLE IF NOT EXISTS dentists (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id),
      dentist_code TEXT UNIQUE,
      specialization TEXT,
      license_number TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS staff (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id),
      staff_code TEXT UNIQUE,
      department TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS clinic_hours (
      id TEXT PRIMARY KEY,
      day_of_week INTEGER NOT NULL,
      open_time TEXT NOT NULL,
      close_time TEXT NOT NULL,
      is_closed INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS schedules (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id),
      role_type TEXT NOT NULL CHECK(role_type IN ('dentist','staff')),
      schedule_date TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      status TEXT DEFAULT 'available'
        CHECK(status IN ('available','blocked','booked')),
      notes TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS appointments (
      id TEXT PRIMARY KEY,
      patient_id TEXT NOT NULL REFERENCES patients(id),
      dentist_id TEXT REFERENCES dentists(id),
      appointment_date TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT,
      status TEXT DEFAULT 'scheduled'
        CHECK(status IN ('scheduled','checked_in','in_progress','completed','cancelled','no_show')),
      treatment_type TEXT,
      notes TEXT,
      fee REAL DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS queue (
      id TEXT PRIMARY KEY,
      patient_id TEXT NOT NULL REFERENCES patients(id),
      appointment_id TEXT REFERENCES appointments(id),
      queue_number INTEGER NOT NULL,
      status TEXT DEFAULT 'waiting'
        CHECK(status IN ('waiting','called','serving','completed','left')),
      estimated_wait_minutes INTEGER DEFAULT 15,
      checked_in_at TEXT DEFAULT (datetime('now')),
      completed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS treatments (
      id TEXT PRIMARY KEY,
      patient_id TEXT NOT NULL REFERENCES patients(id),
      dentist_id TEXT REFERENCES dentists(id),
      appointment_id TEXT REFERENCES appointments(id),
      treatment_name TEXT NOT NULL,
      tooth_number TEXT,
      notes TEXT,
      fee REAL DEFAULT 0,
      treatment_date TEXT DEFAULT (datetime('now')),
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS billing (
      id TEXT PRIMARY KEY,
      patient_id TEXT NOT NULL REFERENCES patients(id),
      appointment_id TEXT REFERENCES appointments(id),
      amount REAL NOT NULL,
      status TEXT DEFAULT 'pending'
        CHECK(status IN ('pending','paid','partial','refunded')),
      payment_method TEXT,
      billed_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS archived_records (
      id TEXT PRIMARY KEY,
      record_id TEXT NOT NULL,
      record_type TEXT NOT NULL,
      name TEXT NOT NULL,
      archived_date TEXT DEFAULT (datetime('now')),
      archived_by TEXT,
      status TEXT DEFAULT 'archived',
      payload TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ai_settings (
      id TEXT PRIMARY KEY,
      setting_key TEXT UNIQUE NOT NULL,
      setting_name TEXT NOT NULL,
      description TEXT,
      enabled INTEGER DEFAULT 0,
      config_json TEXT DEFAULT '{}',
      updated_at TEXT DEFAULT (datetime('now')),
      updated_by TEXT
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      timestamp TEXT DEFAULT (datetime('now')),
      user_id TEXT,
      user_name TEXT,
      role TEXT,
      action TEXT NOT NULL,
      target TEXT,
      ip_address TEXT,
      session_id TEXT,
      result TEXT DEFAULT 'success'
        CHECK(result IN ('success','warning','failed','blocked')),
      details TEXT
    );

    CREATE TABLE IF NOT EXISTS sync_jobs (
      id TEXT PRIMARY KEY,
      status TEXT DEFAULT 'idle'
        CHECK(status IN ('idle','running','completed','failed')),
      started_at TEXT,
      completed_at TEXT,
      records_synced INTEGER DEFAULT 0,
      failed_count INTEGER DEFAULT 0,
      branch_name TEXT,
      connection_status TEXT DEFAULT 'online',
      last_sync_at TEXT,
      notes TEXT,
      initiated_by TEXT
    );

    CREATE TABLE IF NOT EXISTS sync_documents (
      id TEXT PRIMARY KEY,
      filename TEXT,
      extracted_text TEXT,
      reviewed_data TEXT,
      status TEXT DEFAULT 'pending'
        CHECK(status IN ('pending','reviewed','confirmed','rejected')),
      uploaded_by TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      confirmed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS system_status (
      id TEXT PRIMARY KEY DEFAULT 'core',
      infrastructure_online INTEGER DEFAULT 1,
      live_channels INTEGER DEFAULT 7,
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
    CREATE INDEX IF NOT EXISTS idx_users_status ON users(status);
    CREATE INDEX IF NOT EXISTS idx_appointments_date ON appointments(appointment_date);
    CREATE INDEX IF NOT EXISTS idx_audit_timestamp ON audit_logs(timestamp);
    CREATE INDEX IF NOT EXISTS idx_patients_status ON patients(record_status);
  `);
}

module.exports = { initializeSchema };
