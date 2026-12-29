# Team One: project context
Web app for a supervisor. Next.js 16 (App Router, TypeScript, src/), Tailwind v4, Supabase (@supabase/ssr,
publishable and secret keys). Route protection is src/proxy.ts. Project folder: C:\Projects\team-one-web.

## Required
Email OTP login (password + OTP second), roles super_admin > admin > hr > manager > employee, companies,
employees, departments/designations/teams, attendance and reports, leave, holidays, announcements, groups,
calendar and meetings, 1-to-1 and group chat with files, presence, read receipts, notifications, profile.

## Decisions
- Own database; no shared data with the Android app (tell the supervisor).
- super_admin has no company; company switcher on employee and report pages.
- admin manages hr/manager/employee; hr manages manager/employee. No self role change or self approval.
- Manager sees teams where manager_id is them and approves employees in them.
- 09:00-17:00 Asia/Kolkata, late from 09:16; <4h absent, <8h half day, else present; overtime after 8h.
- Weekend off, one check-in a day, no night shifts. Hours calculated only in the database.
- Public sign-up off. Admins cannot read private chats. Notifications are in-app only.
- Profiles are created/edited by server actions with the secret key, after checking caller role and company.
- CSV export escapes values starting with = + - @.
- Theme: #0B0F19 background, #111827 cards, slate-800 borders, #7C3AED/#6366F1 gradients.

## Status
Step 1 files written (SQL 01 and 02 tested on local Postgres with stand-ins only). Not yet run on Supabase.
Next: follow docs/SETUP_GUIDE.md, then Step 2 (login), 3 (design, dashboard), 4 (admin),
5 (attendance, leave), 6 (calendar, chat, groups, profile), 7 (extras, testing, deployment).
