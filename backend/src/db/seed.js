const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const db = require('./connection');
const { initializeSchema } = require('./schema');

function seed() {
  initializeSchema();

  const userCount = db.prepare('SELECT COUNT(*) as c FROM users').get().c;
  if (userCount > 0) {
    console.log('Database already seeded.');
    return;
  }

  const hash = bcrypt.hashSync('Admin@123', 10);
  const dentistHash = bcrypt.hashSync('Dentist@123', 10);
  const staffHash = bcrypt.hashSync('Staff@123', 10);
  const patientHash = bcrypt.hashSync('Patient@123', 10);

  const adminId = uuidv4();
  const dentistUserId = uuidv4();
  const dentistUserId2 = uuidv4();
  const staffUserId = uuidv4();
  const staffUserId2 = uuidv4();
  const patientUserIds = [uuidv4(), uuidv4(), uuidv4(), uuidv4(), uuidv4()];
  const pendingIds = [uuidv4(), uuidv4()];

  const insertUser = db.prepare(`
    INSERT INTO users (id, email, password_hash, full_name, phone, role, operational_role, status, system_id, avatar_initials, verified)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertUser.run(adminId, 'admin@dentasync.clinic', hash, 'System Administrator', '+63-900-000-0001', 'administrator', 'Global Admin', 'operational', 'ADM-001', 'HQ', 1);
  insertUser.run(dentistUserId, 'dr.reyes@dentasync.clinic', dentistHash, 'Dr. Elena Reyes', '+63-900-111-0001', 'dentist', 'Lead Orthodontist', 'operational', 'DEN-001', 'ER', 1);
  insertUser.run(dentistUserId2, 'dr.santos@dentasync.clinic', dentistHash, 'Dr. Marco Santos', '+63-900-111-0002', 'dentist', 'General Dentist', 'operational', 'DEN-002', 'MS', 1);
  insertUser.run(staffUserId, 'ana.cruz@dentasync.clinic', staffHash, 'Ana Cruz', '+63-900-222-0001', 'staff', 'Chief Clinic Coordinator', 'operational', 'STF-001', 'AC', 1);
  insertUser.run(staffUserId2, 'ben.lopez@dentasync.clinic', staffHash, 'Ben Lopez', '+63-900-222-0002', 'staff', 'Senior Desk Administrator', 'operational', 'STF-002', 'BL', 1);

  patientUserIds.forEach((id, i) => {
    const names = ['Maria Villanueva', 'Juan Dela Cruz', 'Sofia Mendoza', 'Carlos Rivera', 'Liza Torres'];
    insertUser.run(id, `patient${i + 1}@email.com`, patientHash, names[i], `+63-917-300-000${i + 1}`, 'patient', 'Patient', 'operational', `PAT-U-00${i + 1}`, names[i].split(' ').map(n => n[0]).join(''), 1);
  });

  insertUser.run(pendingIds[0], 'new.staff@email.com', staffHash, 'Patricia Gomez', '+63-918-400-0001', 'staff', 'Front Desk Associate', 'pending', 'STF-PEN-001', 'PG', 0);
  insertUser.run(pendingIds[1], 'new.dentist@email.com', dentistHash, 'Dr. Kevin Morales', '+63-918-400-0002', 'dentist', 'Associate Dentist', 'pending', 'DEN-PEN-001', 'KM', 0);

  const dentistId = uuidv4();
  const dentistId2 = uuidv4();
  db.prepare('INSERT INTO dentists (id, user_id, dentist_code, specialization, license_number) VALUES (?, ?, ?, ?, ?)').run(dentistId, dentistUserId, 'DEN-001', 'Orthodontics', 'PRC-DEN-88421');
  db.prepare('INSERT INTO dentists (id, user_id, dentist_code, specialization, license_number) VALUES (?, ?, ?, ?, ?)').run(dentistId2, dentistUserId2, 'DEN-002', 'General Dentistry', 'PRC-DEN-77210');

  db.prepare('INSERT INTO staff (id, user_id, staff_code, department) VALUES (?, ?, ?, ?)').run(uuidv4(), staffUserId, 'STF-001', 'Operations');
  db.prepare('INSERT INTO staff (id, user_id, staff_code, department) VALUES (?, ?, ?, ?)').run(uuidv4(), staffUserId2, 'STF-002', 'Front Desk');

  const patientIds = [];
  const insertPatient = db.prepare(`
    INSERT INTO patients (id, user_id, patient_code, full_name, email, phone, age, sex, address, last_treatment, record_status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const patientData = [
    ['Maria Villanueva', 34, 'F', 'Root Canal', 'active'],
    ['Juan Dela Cruz', 28, 'M', 'Dental Cleaning', 'active'],
    ['Sofia Mendoza', 41, 'F', 'Crown Placement', 'active'],
    ['Carlos Rivera', 52, 'M', 'Tooth Extraction', 'active'],
    ['Liza Torres', 23, 'F', 'Braces Adjustment', 'active'],
  ];
  patientData.forEach((p, i) => {
    const pid = uuidv4();
    patientIds.push(pid);
    insertPatient.run(pid, patientUserIds[i], `P-2026-00${i + 1}`, p[0], `patient${i + 1}@email.com`, `+63-917-300-000${i + 1}`, p[1], p[2], 'Metro Manila', p[3], p[4]);
  });

  // Archived patient
  const archivedPatientId = uuidv4();
  insertPatient.run(archivedPatientId, null, 'P-2025-099', 'Archived Patient Demo', 'archived@email.com', '+63-900-999-9999', 45, 'M', 'Quezon City', 'Filling', 'archived');
  db.prepare(`UPDATE patients SET archived_at = datetime('now'), archived_by = ? WHERE id = ?`).run(adminId, archivedPatientId);
  db.prepare(`
    INSERT INTO archived_records (id, record_id, record_type, name, archived_by, status, payload)
    VALUES (?, ?, 'patient', ?, ?, 'archived', ?)
  `).run(uuidv4(), archivedPatientId, 'Archived Patient Demo', adminId, JSON.stringify({ patient_code: 'P-2025-099' }));

  // Clinic hours Mon-Sat
  const insertHours = db.prepare('INSERT INTO clinic_hours (id, day_of_week, open_time, close_time, is_closed) VALUES (?, ?, ?, ?, ?)');
  for (let d = 0; d < 7; d++) {
    insertHours.run(uuidv4(), d, d === 0 ? '00:00' : '08:00', d === 0 ? '00:00' : '18:00', d === 0 ? 1 : 0);
  }

  const today = new Date();
  const todayStr = today.toISOString().slice(0, 10);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowStr = tomorrow.toISOString().slice(0, 10);

  // Schedules
  const insertSched = db.prepare(`
    INSERT INTO schedules (id, user_id, role_type, schedule_date, start_time, end_time, status, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertSched.run(uuidv4(), dentistUserId, 'dentist', todayStr, '09:00', '17:00', 'available', 'Morning & afternoon clinic');
  insertSched.run(uuidv4(), dentistUserId2, 'dentist', todayStr, '10:00', '16:00', 'available', 'General practice');
  insertSched.run(uuidv4(), staffUserId, 'staff', todayStr, '08:00', '17:00', 'available', 'Front desk lead');
  insertSched.run(uuidv4(), dentistUserId, 'dentist', tomorrowStr, '09:00', '12:00', 'blocked', 'Continuing education');

  // Appointments
  const insertAppt = db.prepare(`
    INSERT INTO appointments (id, patient_id, dentist_id, appointment_date, start_time, end_time, status, treatment_type, fee)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const apptIds = [];
  const apptSeed = [
    [patientIds[0], dentistId, todayStr, '09:00', '09:45', 'completed', 'Root Canal Follow-up', 3500],
    [patientIds[1], dentistId, todayStr, '10:00', '10:30', 'in_progress', 'Dental Cleaning', 1500],
    [patientIds[2], dentistId2, todayStr, '11:00', '11:45', 'checked_in', 'Crown Check', 2000],
    [patientIds[3], dentistId2, todayStr, '14:00', '14:30', 'scheduled', 'Consultation', 800],
    [patientIds[4], dentistId, todayStr, '15:00', '15:45', 'scheduled', 'Braces Adjustment', 1200],
    [patientIds[0], dentistId, tomorrowStr, '10:00', '10:45', 'scheduled', 'Follow-up', 1000],
    [patientIds[1], dentistId2, todayStr, '16:00', '16:30', 'cancelled', 'Cleaning', 1500],
    [patientIds[2], dentistId, todayStr, '08:00', '08:30', 'no_show', 'Checkup', 800],
  ];
  apptSeed.forEach((a) => {
    const id = uuidv4();
    apptIds.push(id);
    insertAppt.run(id, ...a);
  });

  // Queue
  const insertQueue = db.prepare(`
    INSERT INTO queue (id, patient_id, appointment_id, queue_number, status, estimated_wait_minutes)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  insertQueue.run(uuidv4(), patientIds[1], apptIds[1], 1, 'serving', 0);
  insertQueue.run(uuidv4(), patientIds[2], apptIds[2], 2, 'waiting', 12);
  insertQueue.run(uuidv4(), patientIds[3], apptIds[3], 3, 'waiting', 25);

  // Treatments & billing
  const insertTx = db.prepare(`
    INSERT INTO treatments (id, patient_id, dentist_id, appointment_id, treatment_name, notes, fee, treatment_date)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertTx.run(uuidv4(), patientIds[0], dentistId, apptIds[0], 'Root Canal Follow-up', 'Healing well', 3500, todayStr);
  insertTx.run(uuidv4(), patientIds[1], dentistId, null, 'Dental Cleaning', 'Routine prophylaxis', 1500, todayStr);

  const insertBill = db.prepare(`
    INSERT INTO billing (id, patient_id, appointment_id, amount, status, payment_method)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  insertBill.run(uuidv4(), patientIds[0], apptIds[0], 3500, 'paid', 'card');
  insertBill.run(uuidv4(), patientIds[1], apptIds[1], 1500, 'pending', null);
  insertBill.run(uuidv4(), patientIds[2], null, 2000, 'paid', 'cash');

  // Historical appointments for analytics (past months)
  for (let m = 1; m <= 5; m++) {
    const d = new Date(today);
    d.setMonth(d.getMonth() - m);
    const ds = d.toISOString().slice(0, 10);
    for (let i = 0; i < 8 + m; i++) {
      insertAppt.run(uuidv4(), patientIds[i % patientIds.length], i % 2 === 0 ? dentistId : dentistId2, ds, '10:00', '10:45', i % 7 === 0 ? 'cancelled' : i % 11 === 0 ? 'no_show' : 'completed', 'General Care', 1000 + i * 100);
      insertBill.run(uuidv4(), patientIds[i % patientIds.length], null, 1000 + i * 100, 'paid', 'cash');
    }
  }

  // AI settings
  const insertAI = db.prepare(`
    INSERT INTO ai_settings (id, setting_key, setting_name, description, enabled, config_json)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  insertAI.run(uuidv4(), 'ai_core', 'Amethyst AI Configuration', 'Enable or disable core AI services across the clinic.', 1, JSON.stringify({ model: 'amethyst-core-v2' }));
  insertAI.run(uuidv4(), 'predictive_diagnostics', 'Predictive Diagnostics', 'AI-assisted diagnostic support for clinical decision making.', 1, JSON.stringify({ confidence_threshold: 0.75 }));
  insertAI.run(uuidv4(), 'automated_reminders', 'Automated Reminders', 'Automated appointment and follow-up reminder functions.', 1, JSON.stringify({ channels: ['sms', 'email'] }));
  insertAI.run(uuidv4(), 'waiting_time_prediction', 'Waiting Time Prediction', 'AI-based patient waiting-time prediction for queue management.', 1, JSON.stringify({ window_minutes: 30 }));
  insertAI.run(uuidv4(), 'ai_chatbot', 'AI Chatbot', 'Configure chatbot availability and knowledge settings.', 0, JSON.stringify({ knowledge_base: 'clinic-faq' }));
  insertAI.run(uuidv4(), 'scheduled_updates', 'Scheduled System Updates', 'Manage automated system update settings.', 0, JSON.stringify({ schedule: 'sunday-02:00' }));

  // Sync status
  db.prepare(`
    INSERT INTO sync_jobs (id, status, records_synced, failed_count, branch_name, connection_status, last_sync_at, notes)
    VALUES (?, 'completed', 1284, 2, 'Main Clinic HQ', 'online', datetime('now', '-2 hours'), 'Last full branch sync completed')
  `).run(uuidv4());

  // System status
  db.prepare(`INSERT INTO system_status (id, infrastructure_online, live_channels) VALUES ('core', 1, 7)`).run();

  // Seed audit logs
  const insertAudit = db.prepare(`
    INSERT INTO audit_logs (id, user_id, user_name, role, action, target, ip_address, result, details)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertAudit.run(uuidv4(), adminId, 'System Administrator', 'administrator', 'LOGIN', 'Admin Console', '127.0.0.1', 'success', 'Administrator session established');
  insertAudit.run(uuidv4(), adminId, 'System Administrator', 'administrator', 'USER_APPROVE', 'Patricia Gomez', '127.0.0.1', 'success', 'Pending review logged');
  insertAudit.run(uuidv4(), null, 'Unknown', 'guest', 'LOGIN_FAILED', 'admin@dentasync.clinic', '203.0.113.10', 'failed', 'Invalid credentials');
  insertAudit.run(uuidv4(), adminId, 'System Administrator', 'administrator', 'ARCHIVE_RECORD', 'Archived Patient Demo', '127.0.0.1', 'warning', 'Patient record archived');
  insertAudit.run(uuidv4(), adminId, 'System Administrator', 'administrator', 'AI_SETTINGS_UPDATE', 'predictive_diagnostics', '127.0.0.1', 'success', 'AI setting toggled');
  insertAudit.run(uuidv4(), adminId, 'System Administrator', 'administrator', 'SYNC_DATA', 'Main Clinic HQ', '127.0.0.1', 'success', 'Branch synchronization completed');

  console.log('Database seeded successfully.');
  console.log('Admin login: admin@dentasync.clinic / Admin@123');
}

if (require.main === module) {
  require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
  seed();
}

module.exports = { seed };
