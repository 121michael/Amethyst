import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import 'express-async-errors';

import authRoutes from './routes/auth';
import userRoutes from './routes/users';
import dashboardRoutes from './routes/dashboard';
import patientRoutes from './routes/patients';
import archivedRoutes from './routes/archived';
import scheduleRoutes from './routes/schedule';
import analyticsRoutes from './routes/analytics';
import aiSettingsRoutes from './routes/aiSettings';
import syncRoutes from './routes/sync';
import auditRoutes from './routes/audit';

const app = express();

app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(
  cors({
    origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
    credentials: true,
  })
);
app.use(morgan('dev'));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'DentaSync Amethyst API', time: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api/admin/dashboard', dashboardRoutes);
app.use('/api/admin/users', userRoutes);
app.use('/api/admin/patients', patientRoutes);
app.use('/api/admin/archived', archivedRoutes);
app.use('/api/admin/schedule', scheduleRoutes);
app.use('/api/admin/analytics', analyticsRoutes);
app.use('/api/admin/ai-settings', aiSettingsRoutes);
app.use('/api/admin/sync', syncRoutes);
app.use('/api/admin/audit-logs', auditRoutes);

app.use(
  (
    err: Error & { status?: number },
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    console.error(err);
    res.status(err.status || 500).json({
      message: err.message || 'Internal server error',
    });
  }
);

export default app;
