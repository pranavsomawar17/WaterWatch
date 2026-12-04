WaterWatch — Project Task Specification
Project Overview

Build a professional, full-stack rural community water infrastructure management platform named WaterWatch.

The platform must provide real operational functionality, database persistence, geographical visualization, public reporting, issue tracking, repair management, analytics, and offline capabilities.

This is not a static UI project.

All major modules must connect to real backend APIs and persistent database records.

1. Authentication and Authorization

Implement secure authentication for authorized personnel.

Requirements
User registration by authorized administrators.
Login and logout.
Secure password storage.
Session management.
Role-based access control.
Organization-based data access.
Protected routes.
User profile management.
User Roles
Super Administrator
Organization Administrator
Water Committee Member
Inspector
Repair Worker

Public residents must be able to submit reports without authentication.

2. Water Source Registry

Develop a complete CRUD system for water infrastructure.

Supported Types
Hand Pump
Well
Community Tap
Water Tank
Borehole
Pipeline
Water Treatment Point
Other
Required Fields
Unique Water Source ID.
Name.
Infrastructure type.
Description.
Address / Area / Village.
Latitude.
Longitude.
Installation date.
Operational status.
Community served.
Responsible organization.
Source photographs.
Additional notes.
Last inspection date.
Next inspection date.
Created by.
Created date.
Updated date.
Water Source Statuses
Operational
Limited Service
Needs Inspection
Under Repair
Out of Service
Functional Requirements
Create a water source.
View source details.
Edit source information.
Archive a source.
Upload photographs.
Search by source name or ID.
Filter by type, status, and area.
View inspection history.
View related issues.
Generate a unique QR code.

All records must persist in the database.

3. Interactive Infrastructure Map

Build an interactive geographical map.

Requirements
Fetch water sources from the backend.
Display real database records as map markers.
Use marker styles to distinguish infrastructure status.
Display a popup when selecting a marker.
Provide access to complete source details.
Support zooming and geographical navigation.
Filters
Infrastructure type.
Operational status.
Village / Area.
Needs inspection.
Has open issue.
Marker Popup Information
Water source name.
Source ID.
Infrastructure type.
Current status.
Last inspection.
Open issue count.
View details action.

Important: Never generate random or hardcoded infrastructure markers as actual records.

4. QR Code Identification

Generate a unique QR code for each water source.

Requirements
Generate a unique source identifier.
Generate a QR code linked to the source's public URL.
Store QR identification information.
Allow QR code download.
Allow printing source identification labels.
Resolve QR URLs to the correct database record.
Handle invalid or archived source identifiers.

Example:

Water Source ID: WW-00428

QR URL: https://your-domain.com/source/WW-00428

Scanning the QR code must open the correct water source page.

5. Public Problem Reporting

Residents must be able to report problems without creating an account.

Reporting Categories
No Water
Low Flow
Leak
Broken Pump
Contaminated / Unsafe Appearance
Physical Damage
Other
Optional Information
Problem description.
Photograph.
Contact information.
Functional Requirements
Open reporting page through QR code.
Identify the associated water source automatically.
Select problem category.
Enter optional description.
Upload optional photographs.
Submit report.
Generate unique issue ID.
Display submission confirmation.
Send the report to the management dashboard.
Privacy Requirements
Do not require resident accounts.
Do not require unnecessary personal information.
Protect uploaded photographs.
Apply spam and abuse protection.
Validate uploaded files.
6. Issue Management

Create an issue management dashboard for authorized personnel.

Issue Information
Unique Issue ID.
Related water source.
Problem category.
Priority.
Reported date.
Reporter information, if provided.
Photographs.
Assigned worker/team.
Current status.
Resolution notes.
Created timestamp.
Updated timestamp.
Issue Statuses
Reported
Confirmed
Assigned
Repair in Progress
Resolved
Unable to Resolve
Functional Requirements
View all incoming reports.
Review report details.
Confirm or reject invalid reports.
Set issue priority.
Assign workers or teams.
Change issue status.
Add internal notes.
Add resolution notes.
View complete status history.
Filter by priority, status, area, and date.

Every status change must be recorded in a persistent history table.

7. Repair Management

Build a mobile-friendly repair workflow.

Worker Capabilities
View assigned repair tasks.
Open the related water source.
View reported problems.
View source location on a map.
Update repair status.
Add work notes.
Upload before and after photographs.
Record repair completion.
Submit resolution details.
Repair Information
Repair ID.
Related issue.
Assigned worker.
Assignment date.
Start date.
Completion date.
Work description.
Materials used, if applicable.
Repair photographs.
Resolution notes.
8. Inspection Management

Create an inspection scheduling and tracking system.

Requirements
Schedule inspections.
Assign inspectors.
Record inspection date.
Record inspection results.
Upload inspection photographs.
Add observations.
Record water-source condition.
Set next inspection date.
Track overdue inspections.
Inspection Results
Satisfactory
Minor Issues
Major Issues
Unsafe / Non-functional
9. Dashboard and Analytics

Build a real-time operational dashboard based on database information.

Dashboard Metrics
Total registered water sources.
Operational sources.
Limited-service sources.
Sources under repair.
Out-of-service sources.
Open issues.
Critical priority issues.
Pending inspections.
Overdue inspections.
Completed repairs.
Analytics
Infrastructure status distribution.
Issues by category.
Issues by geographical area.
Monthly reported issues.
Repair completion trends.
Average resolution time.
Recurring infrastructure failures.
Inspection compliance.

All metrics must come from actual database queries.

10. Notifications

Implement notifications for:

New issue reports.
Critical priority issues.
New repair assignments.
Repair status changes.
Upcoming inspections.
Overdue inspections.
Completed repairs.

Provide an in-app notification center.

Email or SMS integration can be added through configurable providers.

11. Progressive Web Application

Develop WaterWatch as a mobile-friendly Progressive Web App.

Requirements
Installable application.
Responsive interface.
Service worker.
Application manifest.
Offline application shell.
Cached authorized data.
Offline report and inspection drafts.
Synchronization when connectivity returns.
Sync status indicators.
Conflict handling.

Offline changes must be queued locally and synchronized safely.

12. Database and Backend

Implement a persistent backend using PostgreSQL.

Main Database Entities
Organizations
Users
Roles
Communities
Water Sources
Source Photos
Issues
Issue History
Repair Assignments
Repair Records
Inspections
Notifications
Audit Logs
Backend Requirements
REST API.
Authentication middleware.
Role-based authorization.
Input validation.
Error handling.
File upload handling.
Database transactions.
Pagination.
Search and filtering.
API documentation.
13. Security and Reliability
Secure authentication.
Password hashing.
Authorization on every protected operation.
Input validation.
SQL injection protection.
Rate limiting.
Secure file upload validation.
Audit logging.
Environment-based secrets.
Database backups.
Data ownership and organization isolation.
14. UI/UX Requirements

Create a professional, modern, responsive interface.

Design Direction
Clean administrative dashboard.
Water-inspired color palette.
Deep blue, teal, and neutral backgrounds.
Clear status indicators.
Professional typography.
Consistent spacing.
Accessible forms.
Responsive tables.
Mobile-friendly cards.
Useful empty states.
Loading and error states.
Main Navigation
Dashboard
Water Sources
Infrastructure Map
Issues
Repairs
Inspections
Analytics
Notifications
Users
Organizations
Settings

Public users should have a separate lightweight reporting interface.

15. Important Development Rules
Do not use fake data as operational records.
Do not use random map markers.
Do not simulate database persistence using local storage.
All core operations must use backend APIs.
All water source IDs must be unique.
QR codes must resolve to actual database records.
Public reports must appear in the management dashboard.
Issue status changes must maintain history.
All access must respect user permissions.
Offline synchronization must avoid duplicate submissions.
Use reusable frontend components.
Maintain clean and modular project architecture.
Final Deliverable

A fully functional WaterWatch platform with:

Working authentication.
Persistent water source registry.
Database-backed interactive map.
Functional QR identification.
Public problem reporting.
Issue management.
Repair assignment and tracking.
Inspection management.
Operational analytics.
Notifications.
Offline-capable PWA.

The final system must be usable by real communities and water management organizations.