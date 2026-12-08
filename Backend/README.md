# MCAET Student Academic Record Management System — FastAPI Backend

Production-oriented FastAPI + MongoDB Atlas + Cloudinary + Resend backend for **Mahamaya College of Agricultural Engineering & Technology (MCAET)**, Akbarpur, Ambedkar Nagar, Uttar Pradesh (Affiliated to **Acharya Narendra Deva University of Agriculture & Technology (ANDUAT)**, Kumarganj, Ayodhya).

---

## 1. Local Setup

```bash
cd Backend
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
# Copy .env.example to .env and fill real credentials:
copy .env.example .env
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

OpenAPI interactive docs (enabled when `APP_ENV != production`):
- Swagger UI: `http://localhost:8000/docs`
- ReDoc: `http://localhost:8000/redoc`
- Health Check: `GET http://localhost:8000/health`

---

## 2. MongoDB Collections & Index Design

Defined in `app/database/indexes.py` and created automatically at startup:

| Collection | Purpose | Key Indexes |
|---|---|---|
| `users` | Auth credentials, role (`student`/`professor`/`admin`), `token_version` | Unique `(email)`, `(role, status)` |
| `refresh_tokens` | Rotated refresh token hashes & reuse detection | Unique `(jti)`, `(user_id, family_id)`, TTL `(expires_at)` |
| `email_verification_tokens` | Hashed 6-digit OTP & link token | `(user_id)`, TTL `(expires_at)` |
| `password_reset_tokens` | Hashed password reset OTP | `(user_id)`, TTL `(expires_at)` |
| `students` | Student profile, admission, 10th/12th, PhD profile, status | Unique `(user_id)`, Unique `(enrollment_number)`, compound `(department_code, programme_code, current_academic_year, section_name, application_status)` |
| `professors` | Faculty profile & admin approval state | Unique `(user_id)`, Unique `(employee_id)`, `(department_code, approval_status)` |
| `departments` | Editable academic departments (FMPE, PFE, SWCE, IDE, REE, CSE, BEAS, ME, AE) | Unique `(code)` |
| `programmes` | Editable UG/PG/PhD programmes & semester counts | Unique `(code)`, `(department_code)` |
| `academic_sessions` | Academic years (e.g. `2026-27`) | Unique `(name)` |
| `sections` | Department/programme/year sections | Unique `(name, department_code, programme_code, academic_year)` |
| `professor_assignments` | `Professor -> Dept -> Programme -> Year -> Section` scope | Unique `(professor_user_id, department_code, programme_code, academic_year, section_name)`, `(professor_id, is_active)` |
| `academic_qualifications` | Previous qualifications (PG/Lateral/PhD) | `(student_id)` |
| `semester_results` | Dynamic semester results + lock state | Unique `(student_id, semester_number, examination_type, academic_session)`, `(student_id, verification_status)` |
| `semester_subjects` | Subject rows per semester result | `(semester_result_id)` |
| `documents` | Cloudinary authenticated metadata (never binary blobs) | Unique `(unique_file_id)`, `(owner_user_id, document_type, is_active)`, `(student_id, is_active)` |
| `verification_records` | Item-level & application-level professor reviews | `(student_id, created_at DESC)` |
| `approval_history` | State transition history | `(entity_id, created_at DESC)` |
| `correction_requests` | Student correction requests for verified/locked records | `(student_id, status)` |
| `notifications` | In-app notifications (`is_read`) | `(user_id, is_read, created_at DESC)` |
| `audit_logs` | Sanitized security & approval audit trail | `(created_at DESC)`, `(actor_user_id, action)` |
| `system_settings` | Institution metadata, directory ref, system flags | Unique `(key)` |

---

## 3. API Endpoints (`/api/v1`)

### Authentication (`/api/v1/auth`)
- `POST /register/student` — Student signup (`EMAIL_VERIFICATION_PENDING` -> `PENDING_ADMIN_APPROVAL` after OTP)
- `POST /register/professor` — Faculty signup (`EMAIL_VERIFICATION_PENDING` -> `PENDING_ADMIN_APPROVAL` after OTP)
- `POST /register/professor/resubmit` — Resubmit a rejected Faculty registration with updated office order details
- `POST /verify-email` — Verify email with 6-digit OTP or token
- `POST /resend-verification` — Resend verification OTP
- `POST /login` — Argon2id check + JWT access/refresh pair (blocks unless both email verified AND `APPROVED`)
- `POST /refresh` — Refresh token rotation with reuse detection
- `POST /logout` — Revoke session / increment `token_version`
- `POST /forgot-password` & `POST /reset-password` — OTP password reset
- `GET /status` — Current user & workflow status

### Academic & Semesters (`/api/v1/academic`)
- `GET /catalog` — Active departments, programmes, sessions, sections & verified college info
- `GET /semesters` — Authenticated student's semester results
- `POST /semesters` — Submit/update unlocked semester result (mandatory `marksheet_doc_id`, blocked for PhD & locked records)

### Students (`/api/v1/students`)
- `GET /me` — Full student record bundle (including `semester_history`)
- `PUT /me/personal`, `PUT /me/admission`, `PUT /me/tenth`, `PUT /me/twelfth` — Multi-step wizard draft saves
- `POST /me/qualifications`, `DELETE /me/qualifications/{id}` — Previous qualifications
- `PUT /me/phd-profile` — PhD coursework, progress, comprehensive exam & thesis status
- `PATCH /me/permitted-profile` — Update permitted contact/hostel info
- `POST /me/submit` — Submit application for professor verification
- `POST /me/correction-requests` — Request edit on locked/verified records
- `POST /me/semester/advance` — Advance `current_semester` by `+1` and record `semester_history`
- `PATCH /me/semester` — Update semester (`+/-1` validated; blocks invalid jumps)
- `GET /me/semester-history` — List semester progression audit history

### Documents (`/api/v1/documents`)
- `POST /upload` — Multipart PDF/JPG/PNG upload (<= 5 MB, magic-byte validated) to Cloudinary (`authenticated`); supports `document_title`, `document_category`, `document_description`, and `upload_date` (`document_title` required when `document_type="other"`)
- `GET /my` — List caller's active documents
- `GET /{document_id}/access-url` — Returns 5-minute signed URL after strict owner/assignment/admin check

### Professors (`/api/v1/professors`) — Approved Professors Only
- `GET /dashboard` — Assigned counts & recent decisions
- `GET /assignments` — Active Department/Programme/Year/Section/Designation/Responsibilities scopes
- `GET /students` — Paginated, filtered students strictly within assigned scopes (supports `approval_status`)
- `GET /students/{student_id}` — Scoped student detail (returns `403` if outside assignment)
- `POST /students/{student_id}/registration-decision` — Approve/Reject scoped student portal registration
- `POST /students/{student_id}/verify` — Approve / Reject / Request Correction for application, semester, qualification, document, or section
- `GET /verification-history` & `PATCH /me`

### Admin (`/api/v1/admin`) & Reports (`/api/v1/reports`) — Admin Only
- `GET /admin/dashboard` — Institutional KPIs (including student registration queue, faculty, depts, academic records, uploaded documents)
- `POST /admin/admins` — Provision additional Administrator accounts
- `GET /admin/professors`, `POST /admin/professors/{id}/decision`, `POST /admin/professor-assignments`, `DELETE /admin/professor-assignments/{id}`
- `GET /admin/students`, `GET /admin/students/{id}`, `POST /admin/students/{id}/registration-decision`, `POST /admin/students/{id}/decision`
- `GET /admin/documents`, `POST /admin/documents/{document_id}/verify` — Filter, view, and verify uploaded student documents
- `PATCH /admin/users/{user_id}/status` — Activate or suspend accounts
- `PUT /admin/departments`, `PUT /admin/programmes`, `PUT /admin/sessions`, `PUT /admin/sections`
- `GET /admin/correction-requests`, `POST /admin/correction-requests/{id}/resolve`
- `GET /admin/audit-logs`, `GET /admin/settings`, `PUT /admin/settings/{key}`
- `GET /admin/analytics` — Live student, academic, document & attendance analytics
- `GET /admin/bulk-import/template`, `POST /admin/bulk-import/preview`, `POST /admin/bulk-import/errors-csv`, `POST /admin/bulk-import/commit`, `GET /admin/bulk-import/history`
- `GET /reports/students/fields`, `POST /reports/students/export` (`preview`/`csv`/`xlsx`/`pdf`)
- `GET /reports/students/me/academic-summary`, `GET /reports/students/me/academic-summary/pdf`, `GET /reports/students/{student_id}/academic-summary/pdf`
- `GET /reports/students?format=csv|json` — Legacy report export

### Notices, Calendar, Timetable, Attendance, Helpdesk & ID Card (`/api/v1`)
- `GET/POST/PUT/DELETE /notices`, `POST /notices/{id}/publish`, `GET /notices/{id}/attachment-url` — Targeted, scheduled, pinned & expiring notices with faculty scoping
- `GET /notifications`, `GET/PUT /notifications/preferences`, `PATCH /notifications/{id}/read`, `POST /notifications/read-all` — Deduplicated dual-channel notifications
- `GET/POST/PUT/DELETE /calendar` — Session dates, exam schedules, practicals, holidays & assignment deadlines
- `GET /timetables/my`, `GET/POST/PUT/DELETE /timetables`, `GET /timetables/faculty-options` — Conflict-free faculty, classroom & section scheduling
- `GET /attendance/roster`, `POST /attendance/mark`, `PATCH /attendance/{id}`, `GET /attendance/my`, `GET /attendance/reports` — Duplicate-protected subject attendance with audit trail
- `POST /helpdesk/tickets`, `GET /helpdesk/tickets/my`, `GET /helpdesk/tickets`, `POST /helpdesk/tickets/{id}/review` — Verified records alter ONLY after authorized approval
- `GET /id-cards/my`, `GET /id-cards/my/pdf`, `GET /id-cards/verify/{token}`, `GET /id-cards/verify-page/{token}` — QR Digital Student ID Card (public verification hides PII/results)
- `GET /students/me/completion` — 8-item verification & profile completion percentage

### ERP Collections Added (`app/database/indexes.py`)
`notices`, `notification_preferences`, `academic_calendar`, `timetables`, `attendance`, `support_tickets`, `id_cards`, `bulk_import_logs` (alongside `notifications` & `audit_logs`).

### Phase 3 Institutional Modules (`/api/v1`)
- **Examinations (`/examinations`):**
  - `GET /examinations/my`, `POST /examinations/{exam_id}/apply`, `GET /examinations/applications/{app_id}/admit-card/pdf`
  - `GET/POST/PUT /examinations`, `GET /examinations/{exam_id}/applications`, `POST /examinations/applications/{app_id}/verify`, `POST /examinations/{exam_id}/publish-results`
  - Evaluates configurable rules (`min_attendance_pct`, `require_profile_approved`, `require_minimum_marked_classes`, `max_allowed_backlogs`, deadline).
- **Online Certificates (`/certificates`):**
  - `POST /certificates`, `GET /certificates/my`, `GET /certificates`, `POST /certificates/{request_id}/review`, `GET /certificates/{request_id}/download-url`
  - Unique `MCAET-CERT-XXXXXX`; enforces real staff-uploaded PDF (`issued_certificate_doc_id`) before marking `Issued`.
- **Subject & Curriculum (`/curriculum`):**
  - `GET /curriculum/my`, `GET/POST /curriculum/subjects`, `GET/PUT /curriculum/snapshots`, `POST /curriculum/allocations`, `GET /curriculum/faculty-workload`
  - Historical session snapshots (`2026-27` vs `2027-28`) remain isolated cleanly.
- **Scholarships (`/scholarships`):**
  - `GET/POST/PUT /scholarships`, `POST /scholarships/{id}/apply`, `GET /scholarships/applications`, `POST /scholarships/applications/{app_id}/review`
  - Advisory eligibility notice never auto-approves incomplete student profiles.
- **Placements & Internships (`/placements`):**
  - `GET/PUT /placements/profile/me`, `GET/POST/PUT /placements/opportunities`, `POST /placements/opportunities/{id}/apply`, `GET /placements/applications/my`, `GET /placements/opportunities/{id}/applications` (Admin-only for resumes & candidate contacts), `POST /placements/applications/{id}/status`, `GET /placements/candidates`, `GET /placements/stats`
- **Alumni Network (`/alumni`):**
  - `POST /alumni/register` (historical `enrollment_number` match), `GET /alumni/me`, `PUT /alumni/me/consent`, `POST /alumni/{id}/verify`, `GET /alumni/directory` (strict opt-in `public_consent`), `GET/POST/DELETE /alumni/events`
- **Feedback & Grievances (`/feedback`, `/grievances`):**
  - `POST/GET /feedback`, `POST /grievances`, `GET /grievances/my`, `GET /grievances/track/{ticket_id}`, `GET /grievances`, `POST /grievances/{id}/respond`
  - Genuine anonymity omits `user_id`, `student_id`, and all PII on write and blocks personal document attachment on anonymous tickets.
- **Global Search, Saved Filters, Health & Private Backups:**
  - `GET /admin/global-search`, `GET/POST/DELETE /reports/saved-filters`, `GET /admin/system/health-metrics`
  - `POST/GET /admin/system/backups`, `GET /admin/system/backups/{id}/download`, `POST /admin/system/backups/{id}/restore` (stored solely in `.gitignore`-excluded `Backend/.private_backups/`, verified by SHA-256 checksum & logged to `audit_logs`).

### Phase 3 Collections Added (`app/database/indexes.py`)
`examinations`, `examination_applications`, `certificate_requests`, `issued_certificates`, `subjects`, `curriculum`, `faculty_subject_allocations`, `scholarships`, `scholarship_applications`, `placement_profiles`, `placement_opportunities`, `placement_applications`, `alumni`, `alumni_events`, `feedback`, `grievance_tickets`, `saved_report_filters`, `backup_logs`.

### Backup & Recovery Operations Guide
1. **Creating a Backup:** Sign in as Admin and navigate to **Backups & System Health** (`POST /api/v1/admin/system/backups`). The server exports serialized snapshots into private local storage (`Backend/.private_backups/`), computes a SHA-256 digest, and writes an immutable entry in `backup_logs`.
2. **Offsite Copy:** Click **Download** (`GET /api/v1/admin/system/backups/{id}/download`) and store the `.json` file securely offsite (never commit backups to Git).
3. **Verifying & Restoring:** Upload/select an intact archive, click **Verify SHA-256 & Restore** (`POST /api/v1/admin/system/backups/{id}/restore` with `confirm_restore: true`). The backend recomputes SHA-256 before writing any collection and records `database_backup_restored` in `audit_logs`.

---

## 4. Production Deployment Guides

### A. Initial Admin Provisioning
Admins can **never** self-register. Set these environment variables before first boot:
- `ADMIN_INITIAL_EMAIL`
- `ADMIN_INITIAL_PASSWORD`

On startup (`app/database/seed.py`), if no admin user exists, the backend creates the initial active Administrator with Argon2id password hashing.

### B. MongoDB Atlas Setup
1. Create an M0/M10 cluster on MongoDB Atlas.
2. Create a database user with readWrite role on `mcaet_academic_records`.
3. Under **Network Access**, allow Render's outbound IPs (or `0.0.0.0/0` with strong credentials + TLS).
4. Copy the `mongodb+srv://...` URI into `MONGODB_URL`.

### C. Cloudinary Setup
1. Create a Cloudinary account and copy `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`.
2. Ensure `CLOUDINARY_SECURE=true`. All documents upload with `type="authenticated"` so raw links are never public; the backend issues 300-second signed URLs only after verifying ownership, professor assignment scope, or admin role.

### D. Resend Setup
1. Verify your institutional sender domain in Resend (`RESEND_FROM_EMAIL`).
2. Add `RESEND_API_KEY` to backend environment variables. All 12 transactional HTML templates work automatically.

### E. Render Deployment
Use `Backend/render.yaml` or configure a Render Web Service:
- **Root Directory:** `Backend`
- **Build Command:** `pip install -r requirements.txt`
- **Start Command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- **Health Check Path:** `/health`
- Set `APP_ENV=production`, `DEBUG=false`, a 64+ character `JWT_SECRET_KEY`, and production `ALLOWED_ORIGINS`.

---

## 5. Security Checklist
- [x] Argon2id password hashing (`argon2-cffi`)
- [x] Short-lived JWT access tokens (15m) + rotated refresh tokens with reuse-detection family revocation
- [x] `token_version` invalidation on logout, password reset, and suspension
- [x] Server-enforced roles (no client-selectable admin role)
- [x] Professor access strictly scoped to active `professor_assignments`
- [x] Professor approval & final Admin approval separated
- [x] Verified semester results locked (`is_locked=true`) against silent modification
- [x] File magic-byte + MIME + 5 MB validation before Cloudinary authenticated upload
- [x] SlowAPI rate limiting on auth/OTP endpoints + Pydantic v2 validation + sanitized audit logs
- [x] Genuine anonymous feedback & grievance storage (omits user/student IDs and blocks PII attachments)
- [x] Placement resume & candidate contact RBAC restriction to authorized Admin/Placement personnel
- [x] Alumni strict opt-in `public_consent` directory field filtering for student viewers
- [x] Private Admin-only database backups with SHA-256 verification and restore audit logging
