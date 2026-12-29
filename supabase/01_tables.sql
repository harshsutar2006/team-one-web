-- Team One: supabase/01_tables.sql (Step 1A: enums, tables, indexes, triggers)
-- Run once on a new Supabase project. RLS is enabled with no policies,
-- so nothing is readable from the app until 02_security.sql is run.
begin;

create type public.user_role as enum ('super_admin','admin','hr','manager','employee');
create type public.attendance_status as enum ('in_progress','present','half_day','absent','on_leave');
create type public.leave_status as enum ('pending','approved','rejected','cancelled');
create type public.leave_type as enum ('casual','sick','earned','unpaid');
create type public.event_type as enum ('event','meeting','reminder');
create type public.event_scope as enum ('company','team','personal');
create type public.group_type as enum ('department','project');
create type public.member_role as enum ('admin','member');

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (btrim(name) <> ''),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  timezone text not null default 'Asia/Kolkata',
  shift_start time not null default '09:00',
  shift_end time not null default '17:00',
  grace_minutes int not null default 15 check (grace_minutes >= 0),
  half_day_hours numeric(4,2) not null default 4,
  full_day_hours numeric(4,2) not null default 8,
  weekly_off int[] not null default '{0,6}',  -- 0 = Sunday, 6 = Saturday
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (shift_end > shift_start),
  check (half_day_hours > 0 and full_day_hours > half_day_hours)
);

create table public.departments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, name), unique (id, organization_id)
);

create table public.designations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations on delete cascade,
  title text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, title), unique (id, organization_id)
);

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations on delete cascade,
  department_id uuid,
  manager_id uuid,
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, name), unique (id, organization_id),
  foreign key (department_id, organization_id) references public.departments (id, organization_id) on delete set null (department_id)
);

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  organization_id uuid references public.organizations on delete cascade,
  role public.user_role not null default 'employee',
  full_name text not null,
  email text not null unique,
  phone text,
  avatar_path text,
  employee_id text,
  department_id uuid,
  designation_id uuid,
  team_id uuid,
  joining_date date not null default current_date,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((role = 'super_admin') = (organization_id is null)),
  unique (organization_id, employee_id), unique (id, organization_id),
  foreign key (department_id, organization_id) references public.departments (id, organization_id) on delete set null (department_id),
  foreign key (designation_id, organization_id) references public.designations (id, organization_id) on delete set null (designation_id),
  foreign key (team_id, organization_id) references public.teams (id, organization_id) on delete set null (team_id)
);

alter table public.teams add foreign key (manager_id, organization_id)
  references public.profiles (id, organization_id) on delete set null (manager_id);

create table public.attendance_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations on delete cascade,
  user_id uuid not null,
  work_date date not null,
  check_in_at timestamptz,
  check_out_at timestamptz,
  working_minutes int not null default 0,
  late_minutes int not null default 0,
  overtime_minutes int not null default 0,
  is_late boolean not null default false,
  status public.attendance_status not null default 'in_progress',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, work_date),
  check (check_out_at is null or check_out_at >= check_in_at),
  foreign key (user_id, organization_id) references public.profiles (id, organization_id) on delete cascade
);

create table public.attendance_corrections (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations on delete cascade,
  user_id uuid not null,
  work_date date not null,
  requested_check_in timestamptz not null,
  requested_check_out timestamptz not null,
  reason text not null,
  status public.leave_status not null default 'pending',
  reviewed_by uuid references public.profiles on delete set null,
  reviewed_at timestamptz,
  review_comment text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (requested_check_out > requested_check_in),
  foreign key (user_id, organization_id) references public.profiles (id, organization_id) on delete cascade
);

create table public.leave_requests (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations on delete cascade,
  user_id uuid not null,
  leave_type public.leave_type not null,
  start_date date not null,
  end_date date not null,
  is_half_day boolean not null default false,
  reason text not null,
  status public.leave_status not null default 'pending',
  reviewed_by uuid references public.profiles on delete set null,
  reviewed_at timestamptz,
  review_comment text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date),
  check (not is_half_day or start_date = end_date),
  foreign key (user_id, organization_id) references public.profiles (id, organization_id) on delete cascade
);

create table public.leave_balances (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations on delete cascade,
  user_id uuid not null,
  year int not null,
  leave_type public.leave_type not null,
  allocated_days numeric(5,1) not null default 0 check (allocated_days >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, year, leave_type),
  foreign key (user_id, organization_id) references public.profiles (id, organization_id) on delete cascade
);

create table public.holidays (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations on delete cascade,
  holiday_date date not null,
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, holiday_date)
);

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations on delete cascade,
  title text not null,
  body text not null,
  is_pinned boolean not null default false,
  created_by uuid references public.profiles on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations on delete cascade,
  department_id uuid,
  name text not null,
  description text,
  group_type public.group_type not null default 'project',
  created_by uuid references public.profiles on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (department_id, organization_id) references public.departments (id, organization_id) on delete set null (department_id)
);

create table public.group_members (
  group_id uuid not null references public.groups on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  role public.member_role not null default 'member',
  created_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create table public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations on delete cascade,
  team_id uuid,
  title text not null,
  description text,
  location text,
  event_type public.event_type not null default 'event',
  scope public.event_scope not null default 'personal',
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  remind_minutes_before int check (remind_minutes_before >= 0),
  created_by uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at >= starts_at),
  check ((scope = 'team') = (team_id is not null)),
  foreign key (team_id, organization_id) references public.teams (id, organization_id) on delete cascade
);

create table public.event_attendees (
  event_id uuid not null references public.calendar_events on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  response text not null default 'pending' check (response in ('pending','accepted','declined')),
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations on delete cascade,
  is_group boolean not null default false,
  group_id uuid unique references public.groups on delete cascade,
  title text,
  direct_key text,
  last_message_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, direct_key)
);

create table public.conversation_members (
  conversation_id uuid not null references public.conversations on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  last_read_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations on delete cascade,
  sender_id uuid references public.profiles on delete set null,
  body text,
  attachment_path text,
  attachment_name text,
  attachment_type text,
  attachment_size bigint,
  created_at timestamptz not null default now(),
  check (coalesce(btrim(body), '') <> '' or attachment_path is not null)
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  title text not null,
  body text,
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations on delete cascade,
  actor_id uuid references public.profiles on delete set null,
  action text not null,
  entity text not null,
  entity_id uuid,
  details jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create index on public.profiles (team_id);
create index on public.teams (manager_id);
create index on public.attendance_logs (organization_id, work_date);
create index on public.attendance_corrections (organization_id, status);
create index on public.leave_requests (organization_id, status);
create index on public.leave_requests (user_id, start_date);
create index on public.announcements (organization_id, created_at desc);
create index on public.group_members (user_id);
create index on public.calendar_events (organization_id, starts_at);
create index on public.event_attendees (user_id);
create index on public.conversation_members (user_id);
create index on public.messages (conversation_id, created_at desc);
create index on public.notifications (user_id, created_at desc);
create index on public.activity_logs (organization_id, created_at desc);

create function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end $$;

do $$
declare t text;
begin
  for t in select table_name from information_schema.columns
           where table_schema = 'public' and column_name = 'updated_at' loop
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t);
  end loop;
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

commit;
