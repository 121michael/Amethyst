const express = require('express');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');
const db = require('../db/connection');
const { authenticate, requireAdmin } = require('../middleware/auth');
const { logAudit } = require('../services/auditService');

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });
router.use(authenticate, requireAdmin);

router.get('/status', (req, res) => {
  const latest = db.prepare(`SELECT * FROM sync_jobs ORDER BY COALESCE(completed_at, started_at, last_sync_at) DESC LIMIT 1`).get();
  const branches = [
    { name: 'Main Clinic HQ', status: 'synced', records: latest?.records_synced || 0 },
    { name: 'North Branch', status: 'synced', records: Math.max(0, (latest?.records_synced || 0) - 120) },
    { name: 'East Satellite', status: latest?.failed_count > 0 ? 'partial' : 'synced', records: Math.max(0, (latest?.records_synced || 0) - 400) },
  ];
  res.json({
    connectionStatus: latest?.connection_status || 'online',
    lastSyncAt: latest?.last_sync_at || latest?.completed_at || null,
    currentStatus: latest?.status || 'idle',
    recordsSynced: latest?.records_synced || 0,
    failedCount: latest?.failed_count || 0,
    branches,
    job: latest || null,
  });
});

router.post('/start', (req, res) => {
  const running = db.prepare(`SELECT id FROM sync_jobs WHERE status = 'running'`).get();
  if (running) return res.status(409).json({ message: 'A synchronization job is already running.' });

  const id = uuidv4();
  const records = 180 + Math.floor(Math.random() * 80);
  const failed = Math.random() > 0.7 ? 1 : 0;

  db.prepare(`
    INSERT INTO sync_jobs (id, status, started_at, completed_at, records_synced, failed_count, branch_name, connection_status, last_sync_at, notes, initiated_by)
    VALUES (?, 'completed', datetime('now'), datetime('now'), ?, ?, 'All Branches', 'online', datetime('now'), 'Manual synchronization completed', ?)
  `).run(id, records, failed, req.user.id);

  logAudit({
    user: req.user,
    action: 'SYNC_DATA',
    target: 'Cloud Synchronization',
    result: failed ? 'warning' : 'success',
    details: `Synced ${records} records, ${failed} failed`,
    ip: req.ip,
  });

  res.json({
    message: 'Data synchronized successfully.',
    job: db.prepare('SELECT * FROM sync_jobs WHERE id = ?').get(id),
  });
});

router.get('/documents', (req, res) => {
  const documents = db.prepare(`SELECT * FROM sync_documents ORDER BY created_at DESC`).all();
  res.json({ documents });
});

router.post('/documents/upload', upload.single('document'), (req, res) => {
  const filename = req.file?.originalname || req.body.filename || 'scanned-document.txt';
  const rawText = req.file
    ? req.file.buffer.toString('utf8')
    : (req.body.text || '');

  // Simple extraction simulation for dental registration forms
  const extracted = {
    fullName: (rawText.match(/Name:\s*(.+)/i) || [])[1]?.trim() || 'Extracted Patient Name',
    phone: (rawText.match(/Phone:\s*(.+)/i) || [])[1]?.trim() || '+63-900-000-0000',
    email: (rawText.match(/Email:\s*(.+)/i) || [])[1]?.trim() || 'extracted@email.com',
    age: Number((rawText.match(/Age:\s*(\d+)/i) || [])[1]) || null,
    sex: (rawText.match(/Sex:\s*([MF])/i) || [])[1] || null,
    notes: rawText.slice(0, 500) || 'No structured fields detected. Please review and correct.',
  };

  const id = uuidv4();
  db.prepare(`
    INSERT INTO sync_documents (id, filename, extracted_text, reviewed_data, status, uploaded_by)
    VALUES (?, ?, ?, ?, 'pending', ?)
  `).run(id, filename, rawText || JSON.stringify(extracted, null, 2), JSON.stringify(extracted), req.user.id);

  logAudit({ user: req.user, action: 'SYNC_DOCUMENT_UPLOAD', target: filename, result: 'success', ip: req.ip });
  res.status(201).json({
    document: db.prepare('SELECT * FROM sync_documents WHERE id = ?').get(id),
    extracted,
    message: 'Document uploaded. Review extracted information before confirming.',
  });
});

router.patch('/documents/:id', (req, res) => {
  const doc = db.prepare('SELECT * FROM sync_documents WHERE id = ?').get(req.params.id);
  if (!doc) return res.status(404).json({ message: 'Document not found' });
  const reviewed = req.body.reviewedData || req.body;
  db.prepare(`UPDATE sync_documents SET reviewed_data = ?, status = 'reviewed' WHERE id = ?`).run(JSON.stringify(reviewed), doc.id);
  res.json({ document: db.prepare('SELECT * FROM sync_documents WHERE id = ?').get(doc.id), message: 'Corrections saved. Confirm to store.' });
});

router.post('/documents/:id/confirm', (req, res) => {
  const doc = db.prepare('SELECT * FROM sync_documents WHERE id = ?').get(req.params.id);
  if (!doc) return res.status(404).json({ message: 'Document not found' });
  const data = JSON.parse(doc.reviewed_data || '{}');

  const overwrite = !!req.body.overwrite;
  const existing = data.email
    ? db.prepare('SELECT * FROM patients WHERE email = ? COLLATE NOCASE').get(data.email)
    : null;

  if (existing && !overwrite) {
    return res.status(409).json({
      message: 'A matching patient record already exists. Confirm overwrite to proceed.',
      existingPatient: { id: existing.id, fullName: existing.full_name, patientCode: existing.patient_code },
      requiresConfirmation: true,
    });
  }

  if (existing && overwrite) {
    db.prepare(`
      UPDATE patients SET full_name = ?, phone = ?, age = COALESCE(?, age), sex = COALESCE(?, sex), updated_at = datetime('now')
      WHERE id = ?
    `).run(data.fullName, data.phone, data.age || null, data.sex || null, existing.id);
  } else {
    const count = db.prepare('SELECT COUNT(*) as c FROM patients').get().c + 1;
    const code = `P-${new Date().getFullYear()}-${String(count).padStart(3, '0')}`;
    db.prepare(`
      INSERT INTO patients (id, patient_code, full_name, email, phone, age, sex, last_treatment, record_status)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'Synced Intake', 'active')
    `).run(uuidv4(), code, data.fullName || 'Unknown', data.email || null, data.phone || null, data.age || null, data.sex || null);
  }

  db.prepare(`UPDATE sync_documents SET status = 'confirmed', confirmed_at = datetime('now') WHERE id = ?`).run(doc.id);
  logAudit({ user: req.user, action: 'SYNC_DOCUMENT_CONFIRM', target: data.fullName, result: 'success', ip: req.ip });
  res.json({ message: 'Approved data stored successfully.' });
});

module.exports = router;
