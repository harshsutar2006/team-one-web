# Supabase setup (menu names may differ slightly)
1. supabase.com > New project. Region: Mumbai. Save the database password privately.
2. SQL Editor: run supabase/01_tables.sql, then 02_security.sql, then seed.sql.
3. Authentication > Sign In / Providers: turn off new user sign-ups; Email stays on; OTP length 6.
4. Authentication > Emails > SMTP Settings: add your custom SMTP (needed to send codes to users).
5. Email templates > Magic Link: include the code with {{ .Token }}.
6. Realtime > Settings: turn off public access.
7. Create .env.local in the project root (never share or commit it):

       NEXT_PUBLIC_SUPABASE_URL=
       NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
       SUPABASE_SECRET_KEY=
       SEED_BASE_EMAIL=
       SEED_PASSWORD=

8. node --env-file=.env.local scripts/seed-users.mjs
