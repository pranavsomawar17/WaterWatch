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
9. Installation and Development

WaterWatch is a full-stack TypeScript monorepo (server/ + client/) powered by PostgreSQL + Prisma, Express REST API, React + Vite PWA, Leaflet + OpenStreetMap, Recharts, IndexedDB offline sync, and full multilingual support (English, Hindi, Marathi).

Quick Start (Zero-Setup Local PostgreSQL):
1. Copy .env.example to .env (already configured in .env with USE_EMBEDDED_POSTGRES=true for zero-setup local PostgreSQL in .pgdata/). For external Docker PostGIS, set USE_EMBEDDED_POSTGRES=false and run: docker compose up -d
2. Install dependencies:
   npm install && npm --prefix server install && npm --prefix client install
3. Sync database schema and seed initial data:
   npm --prefix server run db:sync && npm run db:seed
4. Start development servers (API :4000, Web :5173) or build & run unified server (:4000):
   npm run dev
   npm run build && npm start
5. Run automated tests:
   npm test

Seeded Staff Accounts (Password: WaterWatch@2026):
- superadmin@waterwatch.org (Super Administrator)
- admin@waterwatch.org (Organization Administrator)
- committee@waterwatch.org (Water Committee Member)
- inspector@waterwatch.org (Field Inspector)
- worker@waterwatch.org (Repair Worker)
- bhima.admin@waterwatch.org (Secondary Organization Administrator)

Public residents do not need an account and can report issues via /report or /source/WW-00001.

10. Project Status

Development Stage: Full-Stack Implementation Complete

WaterWatch is intended to be a production-oriented operational platform, not merely an informational website or static dashboard.

11. License

License to be determined.