# Staff Kollan Shomiti (স্টাফ কল্যাণ সমিতি)
**Digital Management & Member Welfare Platform**

A full-stack, bilingual (**বাংলা & English**) management system for a Bangladeshi staff welfare association/cooperative society.

## Three Connected Experiences
1. **Public Portal (`/`)** — Accessible without login: Official News Feed (`/news`), Notice Board (`/notices`), Events & Calendar (`/events`), Executive Committee (`/committee`), About (`/about`), Contact (`/contact`), Membership Application (`/join`).
2. **Member Portal (`/member`)** — Protected by server-side authentication: Overview KPIs, Monthly Contributions & Receipts (`/member/finance`), Welfare Applications (`/member/welfare`), Secure Documents (`/member/documents`), In-App Notifications (`/member/notifications`), Printable Digital ID Card & Password Change (`/member/profile`).
3. **Administration Dashboard (`/admin`)** — Strict RBAC (`super_admin`, `admin`, `committee_member`, `accountant`): Live KPIs & Recharts analytics, Member Management & Join Approvals (`/admin/members`), Bilingual News Studio (`/admin/news`), Double-Entry Finance & Accounting (`/admin/finance`), Welfare Review & Auto-Disbursement (`/admin/welfare`), Events (`/admin/events`), Committee (`/admin/committee`), Document Vault (`/admin/documents`), Trial Balance Reports (`/admin/reports`), Audit Logs (`/admin/audit-logs`), Settings & Inbox (`/admin/settings`).

## Quick Start
```bash
npm install
npm run build
npm run start
```
The database initializes and seeds automatically on first request at `./data/shomiti.db` (using Node v24 built-in `node:sqlite`).

## Demo Accounts (Development Only)
All demo accounts use password: **`Shomiti@2026`**
- **Super Admin:** `admin@sks.org.bd`
- **Secretary (Admin):** `secretary@sks.org.bd`
- **Treasurer (Accountant):** `treasurer@sks.org.bd`
- **Committee Member:** `committee@sks.org.bd`
- **General Member:** `member@sks.org.bd`

## Security Architecture
- Passwords hashed with salted `scrypt` + `timingSafeEqual`.
- Cryptographically random sessions stored SHA-256 hashed in SQLite (`HttpOnly`, `SameSite=Lax`).
- Strict server-side RBAC on every protected page and API route.
- Double-entry accounting enforced inside ACID transactions (`SUM(debit) === SUM(credit)`); posted transactions are **immutable** and can only be corrected via reversing journal entries.
- Uploaded files are stored outside `public/` under `./storage/uploads/` and served via `/api/files/[type]/[id]` with RBAC checks.
- All administrative, financial, and auth actions are logged to `audit_logs`.

## PostgreSQL / Supabase Migration
See `supabase/migrations/0001_initial_schema.sql` for the normalized PostgreSQL schema with Row-Level Security enabled.
