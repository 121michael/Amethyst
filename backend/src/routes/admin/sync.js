import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { query } from '../../db/pool.js';
import { writeAudit } from '../../middleware/audit.js';

const router = Router();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const uploadDir = path.join(__dirname, '../../../uploads');
fs.mkdirSync(uploadDir, { recursive: true });

const upload = multer({ dest: uploadDir });

router.get('/status', async (req, res) => {
  try {
    const [last, failed, db] = await Promise.all([
      query(`SELECT * FROM sync_sessions ORDER BY created_at DESC LIMIT 1`),
      query(`SELECT COALESCE(SUM(records_failed),0)::int AS failed FROM sync_sessions`),
      query(`SELECT 1 AS ok`),
    ]);

    const session = last.rows[0] || null;
    res.json({
      databaseOnline: !!db.rows[0]?.ok,
      lastSync: session,
      currentStatus: session?.status || 'idle',
      totalFailed: failed.rows[0].failed,
      branches: [
        {
          name: 'Main Branch',
          status: session?.status === 'failed' ? 'degraded' : 'synced',
          lastSyncedAt: session?.completed_at || session?.started_at || null,
        },
        {
          name: 'Satellite Clinic A',
          status: 'synced',
          lastSyncedAt: session?.completed_at || null,
        },
      ],
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to load sync status.' });
  }
});

router.get('/history', async (req, res) => {
  try {
    const result = await query(
      `SELECT s.*, u.full_name AS initiated_by_name
       FROM sync_sessions s
       LEFT JOIN users u ON u.id = s.initiated_by
       ORDER BY s.created_at DESC
       LIMIT 50`
    );
    res.json({ sessions: result.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to load sync history.' });
  }
});

router.post('/start', async (req, res) => {
  try {
    const body = req.body || {};
    const started = await query(
      `INSERT INTO sync_sessions (status, started_at, branch_name, initiated_by, message)
       VALUES ('running', NOW(), $1, $2, 'Synchronization in progress')
       RETURNING *`,
      [body.branch_name || 'Main Branch', req.user.id]
    );

    // Simulate sync work against live DB counts
    const counts = await query(
      `SELECT
         (SELECT COUNT(*)::int FROM patients) +
         (SELECT COUNT(*)::int FROM appointments) +
         (SELECT COUNT(*)::int FROM users) AS total`
    );

    const records = counts.rows[0].total;
    const completed = await query(
      `UPDATE sync_sessions
       SET status = 'success',
           completed_at = NOW(),
           records_synced = $1,
           records_failed = 0,
           message = 'Cloud synchronization completed successfully'
       WHERE id = $2
       RETURNING *`,
      [records, started.rows[0].id]
    );

    await writeAudit({
      user: req.user,
      action: 'SYNC_DATA',
      target: 'Cloud Synchronization',
      targetId: completed.rows[0].id,
      result: 'success',
      ip: req.ip,
      metadata: { records_synced: records },
    });

    res.json({ session: completed.rows[0], message: 'Data synchronized successfully.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Synchronization failed.' });
  }
});

router.post('/documents/upload', upload.single('document'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'Document file is required.' });
    const raw = fs.readFileSync(req.file.path, 'utf8');
    // Lightweight extraction: parse key:value lines or JSON when possible
    let extracted = {};
    try {
      extracted = JSON.parse(raw);
    } catch {
      raw.split(/\r?\n/).forEach((line) => {
        const m = line.match(/^([^:]+):\s*(.+)$/);
        if (m) extracted[m[1].trim().toLowerCase().replace(/\s+/g, '_')] = m[2].trim();
      });
      if (!Object.keys(extracted).length) {
        extracted = { raw_text: raw.slice(0, 2000) };
      }
    }

    const result = await query(
      `INSERT INTO sync_documents (file_name, file_path, extracted_text, extracted_data, status, uploaded_by)
       VALUES ($1,$2,$3,$4,'pending_review',$5)
       RETURNING *`,
      [req.file.originalname, req.file.path, raw.slice(0, 10000), JSON.stringify(extracted), req.user.id]
    );

    await writeAudit({
      user: req.user,
      action: 'UPLOAD_SYNC_DOCUMENT',
      target: req.file.originalname,
      targetId: result.rows[0].id,
      result: 'success',
      ip: req.ip,
    });

    res.status(201).json({
      document: result.rows[0],
      message: 'Document uploaded. Review extracted information before storing.',
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to upload document.' });
  }
});

router.get('/documents', async (req, res) => {
  try {
    const result = await query(
      `SELECT d.*, u.full_name AS uploaded_by_name
       FROM sync_documents d
       LEFT JOIN users u ON u.id = d.uploaded_by
       ORDER BY d.created_at DESC
       LIMIT 50`
    );
    res.json({ documents: result.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to load documents.' });
  }
});

router.post('/documents/:id/confirm', async (req, res) => {
  try {
    const doc = await query(`SELECT * FROM sync_documents WHERE id = $1`, [req.params.id]);
    if (!doc.rows.length) return res.status(404).json({ message: 'Document not found.' });

    const reviewed = req.body.reviewed_data || doc.rows[0].extracted_data;
    const overwrite = !!req.body.confirm_overwrite;
    const existingPatientId = req.body.existing_patient_id;

    let patientId = existingPatientId || null;

    if (existingPatientId && !overwrite) {
      return res.status(409).json({
        message: 'Existing patient record found. Confirm overwrite to proceed.',
        requiresConfirmation: true,
      });
    }

    if (existingPatientId && overwrite) {
      await query(
        `UPDATE patients SET
           full_name = COALESCE($1, full_name),
           email = COALESCE($2, email),
           phone = COALESCE($3, phone),
           updated_at = NOW()
         WHERE id = $4`,
        [reviewed.full_name || reviewed.name, reviewed.email, reviewed.phone || reviewed.contact_number, existingPatientId]
      );
      patientId = existingPatientId;
    } else if (reviewed.full_name || reviewed.name) {
      const count = await query(`SELECT COUNT(*)::int AS c FROM patients`);
      const code = `PT-${String(count.rows[0].c + 1).padStart(4, '0')}`;
      const created = await query(
        `INSERT INTO patients (patient_code, full_name, email, phone, record_status)
         VALUES ($1,$2,$3,$4,'active') RETURNING id`,
        [code, reviewed.full_name || reviewed.name, reviewed.email || null, reviewed.phone || reviewed.contact_number || null]
      );
      patientId = created.rows[0].id;
    }

    const updated = await query(
      `UPDATE sync_documents
       SET reviewed_data = $1, status = 'confirmed', confirmed_at = NOW(), patient_id = $2
       WHERE id = $3
       RETURNING *`,
      [JSON.stringify(reviewed), patientId, req.params.id]
    );

    await writeAudit({
      user: req.user,
      action: 'CONFIRM_SYNC_DOCUMENT',
      target: updated.rows[0].file_name,
      targetId: updated.rows[0].id,
      result: 'success',
      ip: req.ip,
      metadata: { patientId, overwrite },
    });

    res.json({ document: updated.rows[0], message: 'Approved data stored in PostgreSQL.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to confirm document data.' });
  }
});

export default router;
