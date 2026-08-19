import { Router } from 'express';
import { query } from '../../db/pool.js';
import { writeAudit } from '../../middleware/audit.js';

const router = Router();

router.get('/', async (req, res) => {
  try {
    const result = await query(
      `SELECT a.id, a.record_id, a.record_type, a.name, a.archived_at, a.status, a.payload,
              u.full_name AS archived_by_name
       FROM archived_records a
       LEFT JOIN users u ON u.id = a.archived_by
       WHERE a.status = 'archived'
       ORDER BY a.archived_at DESC`
    );
    res.json({ records: result.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to load archived records.' });
  }
});

router.post('/:id/restore', async (req, res) => {
  try {
    const archived = await query(`SELECT * FROM archived_records WHERE id = $1`, [req.params.id]);
    if (!archived.rows.length) return res.status(404).json({ message: 'Archived record not found.' });
    const record = archived.rows[0];

    if (record.record_type === 'user') {
      await query(
        `UPDATE users SET status = 'active', archived_at = NULL, updated_at = NOW() WHERE id = $1`,
        [record.record_id]
      );
    } else if (record.record_type === 'patient') {
      await query(
        `UPDATE patients SET record_status = 'active', archived_at = NULL, updated_at = NOW() WHERE id = $1`,
        [record.record_id]
      );
      await query(
        `UPDATE users SET status = 'active', archived_at = NULL WHERE id = (SELECT user_id FROM patients WHERE id = $1)`,
        [record.record_id]
      );
    }

    await query(
      `UPDATE archived_records SET status = 'restored', restored_at = NOW() WHERE id = $1`,
      [req.params.id]
    );

    await writeAudit({
      user: req.user,
      action: 'RESTORE_RECORD',
      target: record.name,
      targetId: record.record_id,
      result: 'success',
      ip: req.ip,
    });

    res.json({ message: 'Record restored successfully.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to restore record.' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const result = await query(
      `SELECT a.*, u.full_name AS archived_by_name
       FROM archived_records a
       LEFT JOIN users u ON u.id = a.archived_by
       WHERE a.id = $1`,
      [req.params.id]
    );
    if (!result.rows.length) return res.status(404).json({ message: 'Record not found.' });
    res.json({ record: result.rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to load record.' });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const existing = await query(`SELECT * FROM archived_records WHERE id = $1`, [req.params.id]);
    if (!existing.rows.length) return res.status(404).json({ message: 'Record not found.' });
    const record = existing.rows[0];

    if (record.record_type === 'user') {
      await query(`DELETE FROM users WHERE id = $1`, [record.record_id]);
    } else if (record.record_type === 'patient') {
      await query(`DELETE FROM patients WHERE id = $1`, [record.record_id]);
    }

    await query(`DELETE FROM archived_records WHERE id = $1`, [req.params.id]);

    await writeAudit({
      user: req.user,
      action: 'PERMANENT_DELETE',
      target: record.name,
      targetId: record.record_id,
      result: 'warning',
      ip: req.ip,
    });

    res.json({ message: 'Record permanently deleted.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to permanently delete record.' });
  }
});

export default router;
