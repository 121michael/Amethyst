# DentaSync Amethyst Administrative Suite

Professional administrator command center for **DentaSync** — a web-based dental practice management and patient queuing system.

## Stack

- **Frontend:** React (Vite), React Router, Axios, Recharts, Lucide icons
- **Backend:** Node.js, Express, JWT auth, role-based access control
- **Database:** SQLite via `better-sqlite3` (PostgreSQL-compatible schema; swap-ready for production PostgreSQL)

## Quick Start

```bash
# Install
npm run install:all

# Terminal 1 — API (port 5000)
npm run dev:backend

# Terminal 2 — Admin UI (port 5173)
npm run dev:frontend
```

Open http://localhost:5173 and sign in:

| Role | Email | Password |
|------|-------|----------|
| Administrator | `admin@dentasync.clinic` | `Admin@123` |

Non-admin accounts (dentist/staff/patient) are seeded but blocked from `/admin/*` routes.

## Admin Routes

- `/admin/dashboard` — Dashboard Overview
- `/admin/users` — Manage Users + pending registrations
- `/admin/archived-records` — Archived Registry Vault
- `/admin/patient-records` — Patient Records Vault
- `/admin/schedule` — Clinic Schedule & Roster
- `/admin/analytics` — General Operations Analytics
- `/admin/ai-settings` — Amethyst AI Core Settings
- `/admin/sync-data` — Cloud Data Synchronization
- `/admin/audit-logs` — Security Audit Log

## Security

- JWT bearer authentication on all admin APIs
- `administrator` role required for admin routes (frontend + backend)
- Pending/rejected/suspended accounts cannot access protected dashboards
- Administrative actions are written to the audit log

## Production PostgreSQL

The schema in `backend/src/db/schema.js` maps cleanly to PostgreSQL. For production:

1. Provision PostgreSQL and set `DATABASE_URL`
2. Replace the SQLite adapter with `pg` / Prisma / Knex using the same tables
3. Keep API contracts unchanged — the React admin suite already talks to `/api/admin/*`
