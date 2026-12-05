WaterWatch
Rural Community Water Management System

Track. Monitor. Report. Restore.

WaterWatch is a full-stack, map-based water infrastructure management platform designed to help rural communities, villages, small municipalities, schools, NGOs, and water management organizations monitor and maintain public water infrastructure.

It provides a centralized platform for registering water sources, monitoring their operational status, reporting problems, managing repairs, scheduling inspections, and analyzing infrastructure performance.

1. Problem Statement

Many rural communities manage water infrastructure through disconnected systems such as:

Paper-based maintenance records.
Spreadsheets.
Phone calls and messaging groups.
Verbal reports.
Manual inspection logs.

These methods make it difficult to identify broken infrastructure, track maintenance responsibilities, monitor recurring failures, and understand how long a water source remains unavailable.

WaterWatch addresses these challenges through a centralized digital management system.

2. Project Objectives
Digitize community water infrastructure records.
Provide a centralized registry of water sources.
Display infrastructure on an interactive map.
Enable residents to report problems without creating accounts.
Provide QR-based identification for every water source.
Streamline issue assignment and repair management.
Maintain inspection and maintenance histories.
Provide analytical insights into infrastructure performance.
Support offline field operations through a Progressive Web App (PWA).
3. Core Modules
Module	Description
Water Registry	Register and manage water infrastructure
Interactive Map	Visualize registered infrastructure geographically
QR Identification	Give each water source a unique QR code
Public Reporting	Allow residents to submit reports without accounts
Issue Management	Review, prioritize, and assign reported problems
Repair Management	Track maintenance and repair activities
Inspection Management	Schedule and record inspections
Analytics Dashboard	Analyze infrastructure health and performance
Notifications	Notify relevant users about issues and assignments
Offline PWA	Support field operations with limited connectivity
4. Supported Infrastructure
Hand pumps
Wells
Community taps
Water tanks
Boreholes
Pipelines
Water treatment points
Other community water infrastructure
5. User Categories
System Administrators
Organization Administrators
Water Committee Members
Field Inspectors
Repair Workers
Public Residents

Public residents can report issues without registering an account.

6. Technology Stack

The exact stack can be finalized during implementation.

Layer	Suggested Technology
Frontend	React + TypeScript
Styling	Tailwind CSS
UI Components	shadcn/ui
Backend	Node.js + Express
Database	PostgreSQL
Geospatial Data	PostGIS
ORM	Prisma
Authentication	JWT / Secure Sessions
Maps	Leaflet + OpenStreetMap
QR Generation	QR Code Library
PWA	Service Workers
File Storage	S3-compatible storage
Charts	Recharts
API	REST API
7. Key Capabilities
Water Source Registry

Create, edit, view, archive, and monitor registered water sources.

Interactive Mapping

Display actual database records on a geographical map with filters for infrastructure type, status, area, and open issues.

QR Identification

Generate a unique QR code for every registered source. Scanning the code opens its corresponding public water-source page.

Public Problem Reporting

Allow residents to submit infrastructure problems, descriptions, and optional photographs without creating accounts.

Issue and Repair Management

Provide staff with tools to review reports, assign repair teams, update issue statuses, and document resolutions.

Inspection Management

Schedule inspections, record findings, and track upcoming and overdue inspections.

Analytics

Provide dashboards showing operational infrastructure, unresolved issues, repair performance, recurring failures, and inspection compliance.

Offline Support

Allow field workers to access previously synchronized information and capture updates when connectivity is unavailable.

8. Important Design Principles
Real database persistence.
No randomly generated infrastructure markers.
Role-based access control.
Mobile-first responsive design.
Privacy-conscious public reporting.
Reliable issue history and audit logs.
Offline-first field workflows.
Accessible and easy-to-understand interfaces.
## 9. How to Run This Project

WaterWatch is a full-stack TypeScript monorepo (`server/` + `client/`) powered by PostgreSQL + Prisma, Express REST API, React + Vite PWA, Leaflet + OpenStreetMap, Recharts, IndexedDB offline sync, and full multilingual support (**English**, **हिन्दी (Hindi)**, **मराठी (Marathi)**).

### Prerequisites
- **Node.js 20+** and **npm**
- *(Optional)* Docker / Docker Compose if using an external PostGIS container instead of the built-in local PostgreSQL.

### Option A: Quick Start (Zero-Setup Local PostgreSQL)

By default, `.env` has `USE_EMBEDDED_POSTGRES=true`, which automatically runs a real local PostgreSQL instance and persists data in `.pgdata/`.

1. **Configure environment variables** (already created in `.env`):
   ```bash
   cp .env.example .env
   ```

2. **Install dependencies** (root, server, and client):
   ```bash
   npm install && npm --prefix server install && npm --prefix client install
   ```

3. **Initialize database schema and seed sample rural water data**:
   ```bash
   npm --prefix server run db:sync
   npm run db:seed
   ```

4. **Start the application**:
   - **Development mode** (hot-reload API on `:4000` + Vite PWA on `:5173`):
     ```bash
     npm run dev
     ```
     Open **http://localhost:5173** in your browser.
   - **Production mode** (builds React PWA and serves everything from `:4000`):
     ```bash
     npm run build && npm start
     ```
     Open **http://localhost:4000** in your browser.

### Option B: Using Docker PostgreSQL / PostGIS

1. In `.env`, set `USE_EMBEDDED_POSTGRES=false` and update `DATABASE_URL` to match `docker-compose.yml`:
   ```env
   DATABASE_URL="postgresql://waterwatch:waterwatch_dev_password@localhost:5432/waterwatch?schema=public"
   USE_EMBEDDED_POSTGRES=false
   ```
2. Start PostgreSQL + PostGIS and push the schema:
   ```bash
   docker compose up -d
   npm --prefix server run db:push
   npm run db:seed
   npm run dev
   ```

### Running Tests & Database Backups
- **Run all backend PostgreSQL & frontend i18n tests**:
  ```bash
  npm test
  ```
- **Create a SQL backup** (when `pg_dump` is installed) or download JSON backup from **Settings → Database Backup** (`/api/admin/backup`):
  ```bash
  ./scripts/backup-db.sh
  ```

### Seeded Staff Accounts & Public Access
- **Public Reporting Portal (No Login Required)**: `/report` or scan/open a water source QR URL such as `/source/WW-00001` (archived example: `/source/WW-00010`).
- **Staff Login** (`/login`) — Password for all seeded accounts: `WaterWatch@2026`
  - `superadmin@waterwatch.org` — Super Administrator
  - `admin@waterwatch.org` — Organization Administrator (Sahyadri Gram Panchayat Water Board)
  - `committee@waterwatch.org` — Water Committee Member
  - `inspector@waterwatch.org` — Field Inspector
  - `worker@waterwatch.org` — Repair Worker
  - `bhima.admin@waterwatch.org` — Organization Administrator (Bhima Valley Rural Water Trust)

### Free Cloud Deployment (Neon + Render)
1. Create a free PostgreSQL database on **Neon** (`neon.tech`), copy the connection string, and run `DATABASE_URL="<neon-url>" npm --prefix server run db:push && DATABASE_URL="<neon-url>" npm --prefix server run db:seed`.
2. Deploy as a free **Node Web Service** on **Render** (`render.com`):
   - **Build Command**: `npm install && npm --prefix server install && npm --prefix client install && npm --prefix server run db:generate && npm run build`
   - **Start Command**: `npm start`
   - **Env Vars**: `DATABASE_URL`, `USE_EMBEDDED_POSTGRES=false`, `NODE_ENV=production`, `JWT_SECRET`, `FILE_SIGNING_SECRET`, `APP_ORIGIN=https://<your-app>.onrender.com`.

10. Project Status

Development Stage: Full-Stack Implementation Complete

WaterWatch is intended to be a production-oriented operational platform, not merely an informational website or static dashboard.

11. License

MIT License — see [LICENSE](LICENSE).