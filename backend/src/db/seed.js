import bcrypt from 'bcryptjs';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import pool from './pool.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function sid(prefix, n) {
  return `${prefix}-${String(n).padStart(4, '0')}`;
}

async function seed() {
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await pool.query(schema);

  const existing = await pool.query(`SELECT id FROM users WHERE email = $1`, ['admin@dentasync.local']);
  if (existing.rows.length) {
    console.log('Database already seeded.');
    return;
  }

  const hash = await bcrypt.hash('Admin@123', 10);
  const staffHash = await bcrypt.hash('Staff@123', 10);
  const dentHash = await bcrypt.hash('Dentist@123', 10);
  const patientHash = await bcrypt.hash('Patient@123', 10);

  const admin = await pool.query(
    `INSERT INTO users (system_id, email, password_hash, full_name, phone, role, operational_role, status, avatar_initials, verified_at, approved_at)
     VALUES ($1,$2,$3,$4,$5,'administrator','Global Admin','active','HQ',NOW(),NOW()) RETURNING id`,
    [sid('ADM', 1), 'admin@dentasync.local', hash, 'System Root', '+63-900-000-0001']
  );
  const adminId = admin.rows[0].id;

  const staffRoles = [
    ['Maria Santos', 'Chief Clinic Coordinator', 'maria.santos@dentasync.local', '+63-917-100-1001'],
    ['James Reyes', 'Senior Desk Administrator', 'james.reyes@dentasync.local', '+63-917-100-1002'],
    ['Ana Cruz', 'Front Desk Officer', 'ana.cruz@dentasync.local', '+63-917-100-1003'],
    ['Luis Garcia', 'Records Specialist', 'luis.garcia@dentasync.local', '+63-917-100-1004'],
  ];

  const staffIds = [];
  for (let i = 0; i < staffRoles.length; i++) {
    const [name, opRole, email, phone] = staffRoles[i];
    const r = await pool.query(
      `INSERT INTO users (system_id, email, password_hash, full_name, phone, role, operational_role, status, avatar_initials, verified_at, approved_at, approved_by)
       VALUES ($1,$2,$3,$4,$5,'staff',$6,'active',$7,NOW(),NOW(),$8) RETURNING id`,
      [sid('STF', i + 1), email, staffHash, name, phone, opRole, name.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase(), adminId]
    );
    staffIds.push(r.rows[0].id);
  }

  // Pending staff
  await pool.query(
    `INSERT INTO users (system_id, email, password_hash, full_name, phone, role, operational_role, status, avatar_initials)
     VALUES ($1,$2,$3,$4,$5,'staff','Clinic Assistant','pending','KP')`,
    [sid('STF', 5), 'kira.pend@dentasync.local', staffHash, 'Kira Pendleton', '+63-917-100-1099']
  );

  const dentists = [
    ['Dr. Elena Vargas', 'Orthodontics', 'elena.vargas@dentasync.local', '+63-918-200-2001', 'PRC-DEN-10021'],
    ['Dr. Marco Dela Cruz', 'Oral Surgery', 'marco.delacruz@dentasync.local', '+63-918-200-2002', 'PRC-DEN-10022'],
    ['Dr. Sofia Mendoza', 'General Dentistry', 'sofia.mendoza@dentasync.local', '+63-918-200-2003', 'PRC-DEN-10023'],
  ];
  const dentistIds = [];
  for (let i = 0; i < dentists.length; i++) {
    const [name, spec, email, phone, license] = dentists[i];
    const r = await pool.query(
      `INSERT INTO users (system_id, email, password_hash, full_name, phone, role, operational_role, status, specialization, license_number, avatar_initials, verified_at, approved_at, approved_by)
       VALUES ($1,$2,$3,$4,$5,'dentist',$6,'active',$6,$7,$8,NOW(),NOW(),$9) RETURNING id`,
      [sid('DEN', i + 1), email, dentHash, name, phone, spec, license, name.replace(/Dr\.\s*/, '').split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase(), adminId]
    );
    dentistIds.push(r.rows[0].id);
  }

  const patientPeople = [
    ['Juan Dela Cruz', 'M', '1990-05-12', '+63-919-300-3001', 'juan.dc@email.com', 'Dental Cleaning'],
    ['Patricia Lim', 'F', '1988-11-03', '+63-919-300-3002', 'patricia.lim@email.com', 'Root Canal'],
    ['Carlo Navarro', 'M', '1995-02-21', '+63-919-300-3003', 'carlo.n@email.com', 'Tooth Extraction'],
    ['Bea Alonzo', 'F', '2001-07-18', '+63-919-300-3004', 'bea.alonzo@email.com', 'Braces Adjustment'],
    ['Miguel Torres', 'M', '1982-09-30', '+63-919-300-3005', 'miguel.t@email.com', 'Dental Filling'],
    ['Hannah Go', 'F', '1998-01-14', '+63-919-300-3006', 'hannah.go@email.com', 'Whitening'],
    ['Rico Valdez', 'M', '1979-12-08', '+63-919-300-3007', 'rico.v@email.com', 'Crown Fitting'],
    ['Liza Fernandez', 'F', '1993-04-25', '+63-919-300-3008', 'liza.f@email.com', 'Consultation'],
  ];

  const patientIds = [];
  for (let i = 0; i < patientPeople.length; i++) {
    const [name, sex, dob, phone, email, lastTx] = patientPeople[i];
    const u = await pool.query(
      `INSERT INTO users (system_id, email, password_hash, full_name, phone, role, status, date_of_birth, sex, avatar_initials, verified_at, approved_at, approved_by)
       VALUES ($1,$2,$3,$4,$5,'patient','active',$6,$7,$8,NOW(),NOW(),$9) RETURNING id`,
      [sid('PAT', i + 1), email, patientHash, name, phone, dob, sex, name.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase(), adminId]
    );
    const p = await pool.query(
      `INSERT INTO patients (user_id, patient_code, full_name, email, phone, date_of_birth, sex, last_treatment, record_status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'active') RETURNING id`,
      [u.rows[0].id, sid('PT', i + 1), name, email, phone, dob, sex, lastTx]
    );
    patientIds.push(p.rows[0].id);
  }

  // Archived patient sample
  const archUser = await pool.query(
    `INSERT INTO users (system_id, email, password_hash, full_name, phone, role, status, avatar_initials, archived_at, archived_by)
     VALUES ($1,$2,$3,$4,$5,'patient','archived','OA',NOW(),$6) RETURNING id`,
    [sid('PAT', 99), 'old.archive@email.com', patientHash, 'Omar Archive', '+63-919-300-3099', adminId]
  );
  const archPatient = await pool.query(
    `INSERT INTO patients (user_id, patient_code, full_name, email, phone, sex, last_treatment, record_status, archived_at, archived_by)
     VALUES ($1,$2,$3,$4,$5,'M','Consultation','archived',NOW(),$6) RETURNING id, patient_code, full_name`,
    [archUser.rows[0].id, sid('PT', 99), 'Omar Archive', 'old.archive@email.com', '+63-919-300-3099', adminId]
  );
  await pool.query(
    `INSERT INTO archived_records (record_id, record_type, name, payload, archived_by, status)
     VALUES ($1,'patient',$2,$3,$4,'archived')`,
    [archPatient.rows[0].id, 'Omar Archive', JSON.stringify({ patient_code: archPatient.rows[0].patient_code, email: 'old.archive@email.com' }), adminId]
  );

  await pool.query(
    `INSERT INTO clinic_settings (clinic_name, active_terminals, infrastructure_status)
     VALUES ('DentaSync Main Branch', 7, 'online')`
  );

  // Schedules for dentists (Mon-Fri)
  for (const dentistId of dentistIds) {
    for (let day = 1; day <= 5; day++) {
      await pool.query(
        `INSERT INTO schedules (user_id, schedule_type, day_of_week, start_time, end_time, created_by)
         VALUES ($1,'dentist',$2,'09:00','17:00',$3)`,
        [dentistId, day, adminId]
      );
    }
  }
  for (const staffId of staffIds.slice(0, 2)) {
    for (let day = 1; day <= 5; day++) {
      await pool.query(
        `INSERT INTO schedules (user_id, schedule_type, day_of_week, start_time, end_time, created_by)
         VALUES ($1,'staff',$2,'08:00','17:00',$3)`,
        [staffId, day, adminId]
      );
    }
  }

  // Appointments around today
  const today = new Date();
  const statuses = ['scheduled', 'confirmed', 'completed', 'completed', 'cancelled', 'no_show', 'in_progress', 'completed'];
  for (let i = 0; i < 24; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() - (i % 10));
    const dateStr = d.toISOString().slice(0, 10);
    const hour = 9 + (i % 7);
    const patientId = patientIds[i % patientIds.length];
    const dentistId = dentistIds[i % dentistIds.length];
    const status = statuses[i % statuses.length];
    const fee = [1500, 2500, 3500, 5000, 800, 1200][i % 6];
    const appt = await pool.query(
      `INSERT INTO appointments (patient_id, dentist_id, staff_id, appointment_date, start_time, end_time, status, reason, fee, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
      [patientId, dentistId, staffIds[i % staffIds.length], dateStr, `${String(hour).padStart(2, '0')}:00`, `${String(hour + 1).padStart(2, '0')}:00`, status, 'Clinical visit', fee, adminId]
    );
    if (status === 'completed') {
      await pool.query(
        `INSERT INTO treatments (patient_id, dentist_id, appointment_id, treatment_name, fee, treated_at)
         VALUES ($1,$2,$3,$4,$5,$6::timestamptz)`,
        [patientId, dentistId, appt.rows[0].id, patientPeople[i % patientPeople.length][5], fee, `${dateStr} ${String(hour).padStart(2, '0')}:30:00`]
      );
      await pool.query(
        `INSERT INTO billing_records (patient_id, appointment_id, amount, payment_status, payment_method, description, billed_at)
         VALUES ($1,$2,$3,'paid','cash',$4,$5::timestamptz)`,
        [patientId, appt.rows[0].id, fee, 'Treatment payment', `${dateStr} ${String(hour + 1).padStart(2, '0')}:00:00`]
      );
      await pool.query(
        `INSERT INTO satisfaction_ratings (patient_id, appointment_id, rating, comment)
         VALUES ($1,$2,$3,$4)`,
        [patientId, appt.rows[0].id, 3 + (i % 3), 'Good service']
      );
    }
  }

  // Today's queue
  for (let i = 0; i < 4; i++) {
    await pool.query(
      `INSERT INTO queue_entries (patient_id, queue_number, status, estimated_wait_minutes)
       VALUES ($1,$2,$3,$4)`,
      [patientIds[i], i + 1, i === 0 ? 'in_treatment' : 'waiting', 10 + i * 8]
    );
  }

  const aiDefaults = [
    ['ai_core', 'Amethyst AI Configuration', 'Enable or disable core AI services across DentaSync.', true, { model: 'amethyst-core-v1' }],
    ['predictive_diagnostics', 'Predictive Diagnostics', 'AI-assisted diagnostic support for clinicians.', true, { confidence_threshold: 0.75 }],
    ['automated_reminders', 'Automated Reminders', 'Send automated appointment and follow-up reminders.', true, { channels: ['sms', 'email'] }],
    ['waiting_time_prediction', 'Waiting Time Prediction', 'Predict patient waiting times using queue analytics.', true, { window_minutes: 30 }],
    ['ai_chatbot', 'AI Chatbot', 'Configure chatbot availability and knowledge base.', false, { persona: 'clinic-assistant' }],
    ['scheduled_updates', 'Scheduled System Updates', 'Manage automated system update windows.', false, { cadence: 'weekly' }],
  ];
  for (const [key, label, description, enabled, config] of aiDefaults) {
    await pool.query(
      `INSERT INTO ai_settings (key, label, description, enabled, config, updated_by)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [key, label, description, enabled, JSON.stringify(config), adminId]
    );
  }

  await pool.query(
    `INSERT INTO sync_sessions (status, started_at, completed_at, records_synced, records_failed, branch_name, message, initiated_by)
     VALUES ('success', NOW() - INTERVAL '2 hours', NOW() - INTERVAL '2 hours' + INTERVAL '4 minutes', 128, 0, 'Main Branch', 'Last nightly sync completed', $1)`,
    [adminId]
  );

  await pool.query(
    `INSERT INTO audit_logs (user_id, user_name, user_role, action, target, result, ip_address, session_id)
     VALUES
     ($1,'System Root','administrator','LOGIN','Admin Console','success','127.0.0.1','seed-session'),
     ($1,'System Root','administrator','SEED_DATABASE','PostgreSQL','success','127.0.0.1','seed-session')`,
    [adminId]
  );

  console.log('Seed complete.');
  console.log('Admin login: admin@dentasync.local / Admin@123');
}

seed()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => pool.end());
