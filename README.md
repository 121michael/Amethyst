# DentaSync · Amethyst Administrative Suite

Professional administrator dashboard for **DentaSync** — a web-based dental practice management and patient queuing system.

## Stack

- **Frontend:** React + Vite + TypeScript + Tailwind CSS v4
- **Backend:** Express + Prisma + JWT
- **Database:** PostgreSQL

## Quick Start

### Prerequisites

- Node.js 20+
- PostgreSQL 14+

### Database

```bash
createdb dentasync
# or use the credentials in backend/.env
```

### Setup

```bash
cp backend/.env.example backend/.env   # if present; otherwise edit backend/.env
npm run setup
```

### Run

```bash
npm run dev
```

- Frontend: http://localhost:5173
- API: http://localhost:4000

### Demo Admin Login

```
Email:    admin@dentasync.local
Password: Admin@123
```

## Admin Routes

| Path | Page |
|------|------|
| `/admin/dashboard` | Dashboard Overview |
| `/admin/users` | Manage Users + registration verification |
| `/admin/archived-records` | Archived Registry Vault |
| `/admin/patient-records` | Patient Records Vault |
| `/admin/schedule` | Clinic Schedule & Roster |
| `/admin/analytics` | General Operations Analytics |
| `/admin/ai-settings` | Amethyst AI Core Settings |
| `/admin/sync-data` | Cloud Data Synchronization |
| `/admin/audit-logs` | Security Audit |

All `/admin/*` routes require an authenticated user with the `ADMINISTRATOR` role.

## Features

- Role-based access control (Administrator, Dentist, Dental Staff, Patient)
- User provisioning, approval, suspension, archive/restore
- Patient records with search and treatment/appointment history
- Schedule management with clinic hours
- Live analytics charts from PostgreSQL data
- AI settings with confirmation + audit logging
- Cloud sync with document scan → review → confirm → store workflow
- Security audit trail for administrative actions
