const express = require('express');
const db = require('../db/connection');
const { authenticate, requireAdmin } = require('../middleware/auth');
const { logAudit } = require('../services/auditService');

const router = express.Router();
router.use(authenticate, requireAdmin);

router.get('/', (req, res) => {
  const records = db.prepare(`
    SELECT ar.*, u.full_name as archived_by_name
    FROM archived_records ar
    LEFT JOIN users u ON u.id = ar.archived_by
    WHERE ar.status = 'archived'
    ORDER BY ar.archived_date DESC
  `).all().map((r) => ({
    id: r.id,
    recordId: r.record_id,
    name: r.name,
    recordType: r.record_type,
    archivedDate: r.archived_date,
    archivedBy: r.archived_by_name || 'System',
    status: r.status,
    payload: r.payload ? JSON.parse(r.payload) : null,
  }));
  res.json({ records });
});

router.get('/:id', (req, res) => {
  const r = db.prepare(`
    SELECT ar.*, u.full_name as archived_by_name
    FROM archived_records ar
    LEFT JOIN users u ON u.id = ar.archived_by
    WHERE ar.id = ?
  `).get(req.params.id);
  if (!r) return res.status(404).json({ message: 'Archived record not found' });
  res.json({
    record: {
      id: r.id,
      recordId: r.record_id,
      name: r.name,
      recordType: r.record_type,
      archivedDate: r.archived_date,
      archivedBy: r.archived_by_name || 'System',
      status: r.status,
      payload: r.payload ? JSON.parse(r.payload) : null,
    },
  });
});

router.post('/:id/restore', (req, res) => {
  const r = db.prepare('SELECT * FROM archived_records WHERE id = ?').get(req.params.id);
  if (!r) return res.status(404).json({ message: 'Archived record not found' });

  if (r.record_type === 'user') {
    db.prepare(`UPDATE users SET status = 'operational', verified = 1, archived_at = NULL, archived_by = NULL WHERE id = ?`).run(r.record_id);
  } else if (r.record_type === 'patient') {
    db.prepare(`UPDATE patients SET record_status = 'active', archived_at = NULL, archived_by = NULL WHERE id = ?`).run(r.record_id);
  }

  db.prepare(`UPDATE archived_records SET status = 'restored' WHERE id = ?`).run(r.id);
  logAudit({ user: req.user, action: 'RECORD_RESTORE', target: r.name, result: 'success', details: r.record_type, ip: req.ip });
  res.json({ message: 'Record restored successfully.' });
});

router.delete('/:id', (req, res) => {
  const r = db.prepare('SELECT * FROM archived_records WHERE id = ?').get(req.params.id);
  if (!r) return res.status(404).json({ message: 'Archived record not found' });

  if (r.record_type === 'user') {
    db.prepare('DELETE FROM users WHERE id = ?').run(r.record_id);
  } else if (r.record_type === 'patient') {
    db.prepare('DELETE FROM treatments WHERE patient_id = ?').run(r.record_id);
    db.prepare('DELETE FROM billing WHERE patient_id = ?').run(r.record_id);
    db.prepare('DELETE FROM queue WHERE patient_id = ?').run(r.record_id);
    db.prepare('DELETE FROM appointments WHERE patient_id = ?').run(r.record_id);
    db.prepare('DELETE FROM patients WHERE id = ?').run(r.record_id);
  }

  db.prepare('DELETE FROM archived_records WHERE id = ?').run(r.id);
  logAudit({ user: req.user, action: 'RECORD_DELETE_PERMANENT', target: r.name, result: 'warning', details: r.record_type, ip: req.ip });
  res.json({ message: 'Record permanently deleted.' });
});

module.exports = router;
