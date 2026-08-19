const express = require('express');
const db = require('../db/connection');
const { authenticate, requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate, requireAdmin);

router.get('/stats', (req, res) => {
  const totalUsers = db.prepare(`SELECT COUNT(*) as c FROM users WHERE status != 'archived'`).get().c;
  const activePatients = db.prepare(`SELECT COUNT(*) as c FROM patients WHERE record_status = 'active'`).get().c;
  const activeDentists = db.prepare(`SELECT COUNT(*) as c FROM users WHERE role = 'dentist' AND status = 'operational'`).get().c;
  const activeStaff = db.prepare(`SELECT COUNT(*) as c FROM users WHERE role = 'staff' AND status = 'operational'`).get().c;
  const pendingApprovals = db.prepare(`SELECT COUNT(*) as c FROM users WHERE status = 'pending'`).get().c;
  const today = new Date().toISOString().slice(0, 10);
  const todayAppointments = db.prepare(`SELECT COUNT(*) as c FROM appointments WHERE appointment_date = ?`).get(today).c;
  const queueCount = db.prepare(`SELECT COUNT(*) as c FROM queue WHERE status IN ('waiting','called','serving')`).get().c;
  const completedToday = db.prepare(`SELECT COUNT(*) as c FROM appointments WHERE appointment_date = ? AND status = 'completed'`).get(today).c;
  const archivedRecords = db.prepare(`SELECT COUNT(*) as c FROM archived_records WHERE status = 'archived'`).get().c;
  const system = db.prepare(`SELECT * FROM system_status WHERE id = 'core'`).get() || {
    infrastructure_online: 1,
    live_channels: 7,
  };

  res.json({
    totalUsers,
    activePatients,
    activeDentists,
    activeStaff,
    pendingApprovals,
    todayAppointments,
    patientsInQueue: queueCount,
    completedAppointments: completedToday,
    archivedRecords,
    systemStatus: {
      infrastructureOnline: !!system.infrastructure_online,
      liveChannels: system.live_channels,
      label: system.infrastructure_online ? 'Core Infrastructure Online' : 'Core Infrastructure Degraded',
    },
  });
});

router.get('/system-status', (req, res) => {
  const system = db.prepare(`SELECT * FROM system_status WHERE id = 'core'`).get();
  res.json({
    infrastructureOnline: !!system?.infrastructure_online,
    liveChannels: system?.live_channels || 0,
    label: system?.infrastructure_online ? 'Core Infrastructure Online' : 'Core Infrastructure Degraded',
    updatedAt: system?.updated_at,
  });
});

module.exports = router;
