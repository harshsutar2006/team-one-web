# Team One
 
A web app for managing employees, attendance, leave and team communication across companies.
 
## Features
 
- **Login:** email OTP, or password followed by OTP. Public sign-up is off.
- **Roles:** Super Admin, Admin, HR, Manager, Employee.
- **Administration:** companies and shift settings, employees (with CSV import), departments, designations, teams, holidays, announcements, activity log.
- **Attendance:** check-in and check-out, late marks, overtime, monthly summary, corrections, daily and monthly reports with CSV export.
- **Leave:** full and half day requests, approvals, balances.
- **Communication:** private and group chat with file sharing, read receipts and online status, calendar with meeting invites, in-app notifications and reminders.
 
## Tech stack
 
Next.js 16 (App Router, TypeScript), Tailwind CSS v4, Supabase (Postgres, Auth, Storage, Realtime), Brevo SMTP for login codes, deployed on Netlify.
 
## Run locally
 
Requires Node.js 22 or newer.
 
```bash
git clone https://github.com/harshsutar2006/team-one-web.git
cd team-one-web
npm install
```
 
Copy `.env.local.example` to `.env.local` and fill it in:
 
| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key |
| `SUPABASE_SECRET_KEY` | Secret key (server only) |
| `SEED_BASE_EMAIL` | Inbox used to create test accounts |
| `SEED_PASSWORD` | Password for new test accounts |
 
Never commit `.env.local`.
 
```bash
npm run dev
```
 
Open http://localhost:3000.
 
## Database setup
 
In the Supabase SQL Editor, run these once, in order:
 
1. `supabase/01_tables.sql`
2. `supabase/02_security.sql`
3. `supabase/seed.sql`
4. `supabase/03_activity.sql`
 
Then create the five test accounts:
 
```bash
node --env-file=.env.local scripts/seed-users.mjs
```
 
## Supabase settings
 
- Turn off new user sign-ups. Keep the Email provider on.
- Set the email OTP length to 6.
- Configure custom SMTP.
- Put `{{ .Token }}` in the Magic Link email template.
- Turn off public access for Realtime.
- Set the Site URL to the deployed address.
 
## Deployment (Netlify)
 
Import the repository and add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `SUPABASE_SECRET_KEY` as environment variables. Do not add the `SEED_` variables. Redeploy after changing any variable.
 
## Attendance rules
 
- Default shift 09:00 to 17:00 (Asia/Kolkata), configurable per company.
- Late after a 15 minute grace period.
- Under 4 hours is absent, under 8 hours is a half day, otherwise present. Time beyond 8 hours is overtime.
- Saturday and Sunday off by default. One check-in per day. Night shifts are not supported.
 
## Security
 
Row Level Security is enabled on all tables, data is separated by company, and access requires an OTP-verified session. Storage buckets are private.
 
## Known limitations
 
- The web app has its own database and does not share data with the Android app.
- Notifications and reminders appear only while the app is open.
- Online status reflects people who have the Chat page open.
- Email is sent from a free sender address, so codes may land in spam.
- Full role-by-role testing is still pending.
 
