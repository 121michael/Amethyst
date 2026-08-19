require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const { initializeSchema } = require('./db/schema');
const { seed } = require('./db/seed');

initializeSchema();
seed();

const app = express();
app.use(cors({ origin: process.env.CORS_ORIGIN || true, credentials: true }));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'DentaSync Amethyst API', timestamp: new Date().toISOString() });
});

app.use('/api/auth', require('./routes/auth'));
app.use('/api/admin/dashboard', require('./routes/dashboard'));
app.use('/api/admin/users', require('./routes/users'));
app.use('/api/admin/patients', require('./routes/patients'));
app.use('/api/admin/archived', require('./routes/archived'));
app.use('/api/admin/schedule', require('./routes/schedule'));
app.use('/api/admin/analytics', require('./routes/analytics'));
app.use('/api/admin/ai-settings', require('./routes/aiSettings'));
app.use('/api/admin/sync', require('./routes/sync'));
app.use('/api/admin/audit-logs', require('./routes/audit'));

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ message: err.message || 'Internal server error' });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`DentaSync Amethyst API listening on http://localhost:${PORT}`);
});
