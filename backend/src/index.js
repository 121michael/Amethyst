import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import dotenv from 'dotenv';
import { authenticate, requireAdmin } from './middleware/auth.js';
import authRoutes from './routes/auth.js';
import dashboardRoutes from './routes/admin/dashboard.js';
import usersRoutes from './routes/admin/users.js';
import archivedRoutes from './routes/admin/archived.js';
import patientsRoutes from './routes/admin/patients.js';
import scheduleRoutes from './routes/admin/schedule.js';
import analyticsRoutes from './routes/admin/analytics.js';
import aiSettingsRoutes from './routes/admin/aiSettings.js';
import syncRoutes from './routes/admin/sync.js';
import auditRoutes from './routes/admin/audit.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(
  cors({
    origin: process.env.CORS_ORIGIN || true,
    credentials: true,
  })
);
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan('dev'));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'DentaSync Amethyst API', time: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);

const adminRouter = express.Router();
adminRouter.use(authenticate, requireAdmin);
adminRouter.use('/dashboard', dashboardRoutes);
adminRouter.use('/users', usersRoutes);
adminRouter.use('/archived', archivedRoutes);
adminRouter.use('/patients', patientsRoutes);
adminRouter.use('/schedule', scheduleRoutes);
adminRouter.use('/analytics', analyticsRoutes);
adminRouter.use('/ai-settings', aiSettingsRoutes);
adminRouter.use('/sync', syncRoutes);
adminRouter.use('/audit', auditRoutes);

app.use('/api/admin', adminRouter);

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ message: 'Internal server error.' });
});

app.listen(PORT, () => {
  console.log(`DentaSync Amethyst API listening on :${PORT}`);
});
