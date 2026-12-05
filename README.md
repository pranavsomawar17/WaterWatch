# WaterWatch — Rural Community Water Management System

**Track. Monitor. Report. Restore.**

[![CI](https://github.com/pranavsomawar17/WaterWatch/actions/workflows/ci.yml/badge.svg)](../../actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Languages: EN | HI | MR](https://img.shields.io/badge/Languages-English%20%7C%20%E0%A4%B9%E0%A4%BF%E0%A4%A8%E0%A5%8D%E0%A4%A6%E0%A5%80%20%7C%20%E0%A4%AE%E0%A4%B0%E0%A4%BE%E0%A4%A0%E0%A5%80-teal.svg)](#multilingual--rural-first-design)

WaterWatch is a full-stack, offline-capable Progressive Web App (PWA) and map-based water infrastructure management platform built for rural communities, Gram Panchayats, small municipalities, schools, NGOs, and village water committees.

It replaces paper logs, spreadsheets, and fragmented phone calls with a centralized PostgreSQL-backed system for registering water sources, generating printable QR codes, allowing account-free public problem reporting, streaming real-time issue pop-up alerts, managing field repairs and inspections, and analyzing infrastructure health.

---

## Table of Contents

- [Key Capabilities](#key-capabilities)
- [Multilingual & Rural-First Design](#multilingual--rural-first-design)
- [Role-Based Access Control](#role-based-access-control)
- [Technology Stack](#technology-stack)
- [Project Structure](#project-structure)
- [Quick Start (Local Setup)](#quick-start-local-setup)
- [Using Docker / External PostgreSQL](#using-docker--external-postgresql)
- [How to Use WaterWatch](#how-to-use-waterwatch)
- [Seeded Accounts & Public Routes](#seeded-accounts--public-routes)
- [Testing & Backups](#testing--backups)
- [Free Cloud Deployment](#free-cloud-deployment)
- [License](#license)

---

## Key Capabilities

| Module | Description |
| :--- | :--- |
| **Water Source Registry** | Full CRUD for hand pumps, wells, community taps, water tanks, boreholes, pipelines, and treatment points with unique `WW-xxxxx` IDs, GPS coordinates, photos, and archive/restore. |
| **Interactive Map** | Leaflet + OpenStreetMap view backed directly by PostgreSQL records with status-colored markers, marker clustering, GPS locate, and filters for type, status, village, inspection due, and open issues. |
| **QR Identification** | Auto-generated QR codes linking to `/source/<CODE>`, PNG/SVG downloads, trilingual printable village labels, in-app camera QR scanner, plus graceful handling for invalid or archived QR codes. |
| **Public Problem Reporting** | No-login resident portal with large icon-driven categories, optional photo upload, optional contact info, rate limiting + honeypot spam protection, and Issue ID tracking. |
| **Live Issue Pop-Up Alerts** | Real-time Server-Sent Events (SSE) stream (`GET /api/notifications/stream`) that displays an immediate pop-up alert on staff dashboards when a new issue is reported. |
| **Issue & Repair Management** | Triage, priority assignment, persistent `IssueHistory` timeline, repair worker dispatch, before/after repair photo records, material logs, and duration tracking. |
| **Inspection Management** | Scheduled & ad-hoc inspections, 5-point safety checklist, calendar view, next inspection scheduling, and automated overdue inspection alerts. |
| **Analytics & Exports** | Real-time dashboard KPIs, Recharts visualizations, recurring failure detection, inspection compliance rate, UTF-8 BOM CSV exports, and PDF report export. |
| **Offline-First PWA** | Workbox Service Worker + IndexedDB cache & sync queue with duplicate-prevention (`clientMutationId`) and conflict resolution (`409 Conflict` overwrite or discard). |

---

## Multilingual & Rural-First Design

WaterWatch includes full instant switching across **3 languages** (`EN | हिं | मर`) on all public and staff screens:

- **English (`en`)**
- **हिन्दी / Hindi (`hi`)**
- **मराठी / Marathi (`mr`)**

All UI labels, infrastructure types, problem categories, checklists, notifications, live issue pop-up alerts, and printable QR labels are translated, with large touch targets and visual icons tailored for mobile devices in rural areas.

---

## Role-Based Access Control

Every authenticated role has tailored permissions and strict organization-level data isolation, while sharing a consistent flat light/dark interface:

| Role | Access Scope |
| :--- | :--- |
| **Public Resident** | Account-free QR scanning, issue reporting (`/report`, `/source/:code`), issue tracking |
| **Super Administrator** (`SUPER_ADMIN`) | Cross-organization management, org creation, users, backups, audit logs |
| **Organization Administrator** (`ORG_ADMIN`) | Full management of own organization's sources, users, issues, repairs, analytics |
| **Water Committee Member** (`COMMITTEE_MEMBER`) | Source registry, issue confirmation/triage, repair dispatch, inspection scheduling |
| **Field Inspector** (`INSPECTOR`) | Inspections, checklists, source condition updates, issue logging |
| **Repair Worker** (`REPAIR_WORKER`) | Mobile-friendly assigned repair queue, GPS navigation, before/after photo completion |

---

## Technology Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, React Router, `i18next` / `react-i18next`, Leaflet + `leaflet.markercluster`, Recharts, `qrcode`, `html5-qrcode`, `jspdf`, `html2canvas`, `idb`, `vite-plugin-pwa`
- **Backend:** Node.js 22+, Express, TypeScript, Zod validation, JWT + DB-backed `UserSession` revocation, Multer (magic-byte image validation + HMAC-signed file URLs), Helmet, `express-rate-limit`
- **Database:** PostgreSQL + Prisma ORM (runs zero-setup via `embedded-postgres` in `.pgdata/` or connects to Docker PostGIS / Neon / Supabase)

---

## Project Structure

```text
waterwatch/
├── .github/workflows/ci.yml   # GitHub Actions build & test CI
├── client/                    # React + Vite + Tailwind PWA frontend
│   ├── public/icons/          # PWA icons (192x192, 512x512)
│   └── src/
│       ├── components/        # AppShell, QR modals, SyncDrawer, NewIssuePopup
│       ├── contexts/          # AuthContext, OfflineContext
│       ├── i18n/              # English, Hindi, Marathi translations + parity tests
│       ├── lib/               # API client, IndexedDB cache, sync manager
│       └── pages/             # PublicReport, Dashboard, Sources, Map, Issues, Repairs, Inspections, Analytics, etc.
├── server/                    # Express + Prisma + PostgreSQL backend
│   ├── prisma/                # schema.prisma & rural village seed.ts
│   ├── src/
│   │   ├── config/            # Environment & path resolution
│   │   ├── db/                # Prisma client & embedded PostgreSQL manager
│   │   ├── middleware/        # Auth, RBAC, error handling
│   │   ├── routes/            # REST endpoints & SSE notification stream
│   │   └── utils/             # Event bus, uploads, signed URLs, audit, notifications
│   └── tests/                 # Vitest + Supertest PostgreSQL integration tests
├── scripts/backup-db.sh       # pg_dump database backup helper
├── docker-compose.yml         # Optional PostgreSQL + PostGIS container
├── .env.example               # Sample environment configuration
└── package.json               # Monorepo scripts (dev, build, start, test, db:seed)
```

---

## Quick Start (Local Setup)

### Prerequisites
- **Node.js 20+** and **npm**

By default, `.env.example` sets `USE_EMBEDDED_POSTGRES=true` on port `55432` and persists data in `.pgdata/`, so you do **not** need to install PostgreSQL or Docker separately to run locally.

1. **Clone the repository and create `.env`:**
   ```bash
   git clone https://github.com/pranavsomawar17/WaterWatch.git
   cd WaterWatch
   cp .env.example .env
   ```

2. **Install dependencies:**
   ```bash
   npm install
   npm --prefix server install
   npm --prefix client install
   ```

3. **Generate Prisma client, sync schema, and seed sample data:**
   ```bash
   npm --prefix server run db:generate
   npm --prefix server run db:sync
   npm run db:seed
   ```

4. **Start the app:**
   - **Development mode** (hot-reload API on `:4000` + Vite PWA on `:5173`):
     ```bash
     npm run dev
     ```
     Open **http://localhost:5173**
   - **Production mode** (builds React PWA and serves API + frontend from `:4000`):
     ```bash
     npm run build && npm start
     ```
     Open **http://localhost:4000**

---

## Using Docker / External PostgreSQL

If you prefer Docker PostGIS or an existing PostgreSQL server:

1. Update `.env`:
   ```env
   DATABASE_URL="postgresql://waterwatch:waterwatch_dev_password@localhost:5432/waterwatch?schema=public"
   USE_EMBEDDED_POSTGRES=false
   ```
2. Start the database and run migrations + seed:
   ```bash
   docker compose up -d
   npm --prefix server run db:push
   npm run db:seed
   npm run dev
   ```

---

## How to Use WaterWatch

1. **For Village Residents (Public Reporting):**
   - Scan a water source's QR code (or visit `/report` and enter `WW-00001`).
   - Select your language (`EN` / `हिं` / `मर`), tap the problem category, optionally attach a photo, and submit.
   - Receive a tracking ID (e.g., `ISS-2026-0007`). If offline, the report queues safely in IndexedDB and syncs automatically when connectivity returns.
2. **For Water Committee & Admins:**
   - Sign in at `/login` to view the real-time Dashboard, Infrastructure Map, and Analytics.
   - Whenever a new issue arrives, a live **New Issue Pop-Up** appears with a one-click **View Issue** button.
   - Confirm reports, assign priority, dispatch Repair Workers, download/print trilingual QR labels, and export CSV/PDF reports or JSON backups.
3. **For Inspectors & Repair Workers:**
   - Field Inspectors schedule/complete inspections using the 5-point checklist (online or offline).
   - Repair Workers view their assigned queue, navigate via map directions, start repairs, upload before/after photos, and mark repairs resolved.

---

## Seeded Accounts & Public Routes

- **Public Resident Portal:** `/report` or `/source/WW-00001` (archived QR test: `/source/WW-00010`)
- **Staff Login (`/login`)** — Password for all seeded accounts: `WaterWatch@2026`

| Email | Role | Organization |
| :--- | :--- | :--- |
| `superadmin@waterwatch.org` | Super Administrator | Platform Global / Sahyadri GP |
| `admin@waterwatch.org` | Organization Administrator | Sahyadri Gram Panchayat Water Board |
| `committee@waterwatch.org` | Water Committee Member | Sahyadri Gram Panchayat Water Board |
| `inspector@waterwatch.org` | Field Inspector | Sahyadri Gram Panchayat Water Board |
| `worker@waterwatch.org` | Repair Worker | Sahyadri Gram Panchayat Water Board |
| `bhima.admin@waterwatch.org` | Organization Administrator | Bhima Valley Rural Water Trust |

---

## Testing & Backups

- **Run all backend PostgreSQL integration tests and frontend i18n parity tests:**
  ```bash
  npm test
  ```
- **SQL database backup (requires `pg_dump`):**
  ```bash
  ./scripts/backup-db.sh
  ```
- **In-app JSON backup:** Available to Admins under **Settings → Database Backup** (`GET /api/admin/backup`).

---

## Free Cloud Deployment

> **Note:** On cloud hosts with ephemeral disks, set `USE_EMBEDDED_POSTGRES=false` and connect an external PostgreSQL database.

1. **Database (Free):** Create a PostgreSQL database on [Neon](https://neon.tech) or [Supabase](https://supabase.com) and push the schema + seed:
   ```bash
   DATABASE_URL="<your-postgres-url>" npm --prefix server run db:push
   DATABASE_URL="<your-postgres-url>" npm --prefix server run db:seed
   ```
2. **App Server (Free):** Deploy to [Render](https://render.com) as a **Node Web Service**:
   - **Build Command:** `npm install && npm --prefix server install && npm --prefix client install && npm --prefix server run db:generate && npm run build`
   - **Start Command:** `npm start`
   - **Environment Variables:** `DATABASE_URL`, `USE_EMBEDDED_POSTGRES=false`, `NODE_ENV=production`, `JWT_SECRET`, `FILE_SIGNING_SECRET`, `APP_ORIGIN=https://<your-app>.onrender.com`

### Static Demo UI on Vercel (No Backend Required)
[vercel.json](vercel.json) is pre-configured to deploy the interactive frontend demo (`VITE_DEMO_MODE=true`) directly on [Vercel](https://vercel.com):
1. Import `pranavsomawar17/WaterWatch` in Vercel.
2. Leave the default settings (`vercel.json` sets install, build, `client/dist`, and SPA rewrites automatically).
3. Click **Deploy** — users can test EN/HI/MR switching, public QR reporting, map views, charts, and all demo accounts (`WaterWatch@2026`).

---

## License

MIT License — see [LICENSE](LICENSE).