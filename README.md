# DentaSync – Amethyst Administrative Suite

Web-based dental practice management and patient queuing system with a centralized **Administrator Dashboard**.

## Stack

- **Frontend:** React 19 + Vite + React Router + Axios + Recharts + Lucide
- **Backend:** Node.js + Express + JWT + PostgreSQL
- **Theme:** Amethyst / dark purple enterprise medical dashboard

## Quick start

### Prerequisites

- Node.js 20+
- PostgreSQL 14+

### Database

```bash
# Create role + database (example)
createuser dentasync -P   # password: dentasync_dev
createdb dentasync -O dentasync
```

### Backend

```bash
cd backend
cp .env.example .env   # adjust DATABASE_URL / JWT_SECRET
npm install
npm run seed
npm run dev            # http://localhost:5000
```

### Frontend

```bash
cd frontend
npm install
npm run dev            # http://localhost:5173
```

### Default administrator

| Field | Value |
|-------|-------|
| Email | `admin@dentasync.local` |
| Password | `Admin@123` |

Other seeded roles use `Staff@123`, `Dentist@123`, and `Patient@123`.

## Admin routes

- `/admin/dashboard` – Dashboard Overview
- `/admin/users` – Manage Users + registration verification
- `/admin/archived-records` – Archived Registry Vault
- `/admin/patient-records` – Patient Records Vault
- `/admin/schedule` – Clinic Schedule & Roster
- `/admin/analytics` – General Operations Analytics
- `/admin/ai-settings` – Amethyst AI Core Settings
- `/admin/sync-data` – Cloud Data Synchronization
- `/admin/audit-logs` – Security Audit Log

All `/admin/*` routes require an authenticated user with the `administrator` role.

## API

| Area | Base path |
|------|-----------|
| Auth | `/api/auth` |
| Admin | `/api/admin/*` (JWT + admin role) |
| Health | `/api/health` |
