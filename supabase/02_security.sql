-- Team One: supabase/02_security.sql (Step 1B). Run once, after 01_tables.sql.
begin;
create schema private;
grant usage on schema private to authenticated;

-- ===== Who is calling =====
-- Returns the user id only for an OTP-verified session of an active user in an active company.
create function private.uid() returns uuid language sql stable security definer set search_path = '' as $$
  select p.id from public.profiles p left join public.organizations o on o.id = p.organization_id
  where p.id = auth.uid() and p.is_active and (p.organization_id is null or o.is_active)
    and exists (select 1 from jsonb_array_elements(coalesce(auth.jwt()->'amr','[]'::jsonb)) a
                where a->>'method' in ('otp','magiclink'))
$$;
create function private.my_role() returns public.user_role language sql stable security definer set search_path = '' as $$
  select role from public.profiles where id = private.uid() $$;
create function private.my_org() returns uuid language sql stable security definer set search_path = '' as $$
  select organization_id from public.profiles where id = private.uid() $$;
create function private.can_access_org(org uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(private.my_role() = 'super_admin' or org = private.my_org(), false) $$;
create function private.is_staff(org uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(private.my_role() = 'super_admin' or (private.my_role() in ('admin','hr') and org = private.my_org()), false) $$;
create function private.manages_team(team uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.teams where id = team and manager_id = private.uid()) $$;
create function private.can_view_user(target uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = target and
    (p.id = private.uid() or private.is_staff(p.organization_id) or private.manages_team(p.team_id))) $$;
create function private.can_approve(target uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = target and p.id <> private.uid() and (
    private.my_role() = 'super_admin'
    or (p.organization_id = private.my_org() and (
         (private.my_role() = 'admin' and p.role in ('hr','manager','employee'))
      or (private.my_role() = 'hr' and p.role in ('manager','employee'))
      or (private.my_role() = 'manager' and p.role = 'employee' and private.manages_team(p.team_id)))))) $$;
create function private.in_group(g uuid, admin_only boolean default false) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.group_members where group_id = g and user_id = private.uid()
                 and (not admin_only or role = 'admin')) $$;
create function private.can_manage_group(g uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.groups where id = g and private.can_access_org(organization_id)
                 and (private.is_staff(organization_id) or private.in_group(g, true))) $$;
create function private.in_conversation(c text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.conversation_members where conversation_id::text = c and user_id = private.uid()) $$;
create function private.is_attendee(e uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.event_attendees where event_id = e and user_id = private.uid()) $$;
create function private.owns_event(e uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.calendar_events where id = e and created_by = private.uid()) $$;

-- ===== Grants (users edit only the listed columns) =====
grant usage on schema public to authenticated, service_role;
grant all on all tables in schema public to service_role;
grant select on all tables in schema public to authenticated;
grant insert, update, delete on public.organizations, public.departments, public.designations, public.teams,
  public.holidays, public.announcements, public.groups, public.group_members, public.calendar_events,
  public.leave_balances to authenticated;
grant update (full_name, phone, avatar_path) on public.profiles to authenticated;
grant insert (organization_id, user_id, work_date, requested_check_in, requested_check_out, reason) on public.attendance_corrections to authenticated;
grant insert (organization_id, user_id, leave_type, start_date, end_date, is_half_day, reason) on public.leave_requests to authenticated;
grant insert (conversation_id, sender_id, body, attachment_path, attachment_name, attachment_type, attachment_size) on public.messages to authenticated;
grant insert, delete on public.event_attendees to authenticated;
grant update (response) on public.event_attendees to authenticated;
grant update (read_at) on public.notifications to authenticated;
grant delete on public.notifications to authenticated;

-- ===== Row level security =====
create policy read on public.organizations for select to authenticated using (private.can_access_org(id));
create policy manage on public.organizations for all to authenticated
  using (private.my_role() = 'super_admin') with check (private.my_role() = 'super_admin');

do $$
declare t text;
begin
  foreach t in array array['departments','designations','teams','holidays','announcements'] loop
    execute format('create policy read on public.%I for select to authenticated using (private.can_access_org(organization_id))', t);
    execute format('create policy manage on public.%I for all to authenticated using (private.is_staff(organization_id)) with check (private.is_staff(organization_id))', t);
  end loop;
  foreach t in array array['attendance_logs','attendance_corrections','leave_requests','leave_balances'] loop
    execute format('create policy read on public.%I for select to authenticated using (private.can_view_user(user_id))', t);
  end loop;
  foreach t in array array['attendance_corrections','leave_requests'] loop
    execute format('create policy request on public.%I for insert to authenticated with check (user_id = private.uid() and organization_id = private.my_org())', t);
  end loop;
end $$;
create policy manage on public.leave_balances for all to authenticated
  using (private.is_staff(organization_id) and user_id <> private.uid())
  with check (private.is_staff(organization_id) and user_id <> private.uid());

create policy read on public.profiles for select to authenticated
  using (id = private.uid() or private.can_access_org(organization_id));
create policy own on public.profiles for update to authenticated using (id = private.uid())
  with check (id = private.uid() and (avatar_path is null or avatar_path like id::text || '/%'));

create policy read on public.groups for select to authenticated
  using (private.is_staff(organization_id) or (private.can_access_org(organization_id) and private.in_group(id)));
create policy create_group on public.groups for insert to authenticated with check (private.is_staff(organization_id));
create policy edit_group on public.groups for update to authenticated
  using (private.can_manage_group(id)) with check (private.can_access_org(organization_id));
create policy delete_group on public.groups for delete to authenticated using (private.is_staff(organization_id));
create policy read on public.group_members for select to authenticated
  using (private.in_group(group_id) or private.can_manage_group(group_id));
create policy manage on public.group_members for all to authenticated
  using (private.can_manage_group(group_id)) with check (private.can_manage_group(group_id));

create policy read on public.calendar_events for select to authenticated using (
  private.can_access_org(organization_id) and (scope = 'company' or created_by = private.uid() or private.is_attendee(id)
    or (scope = 'team' and (private.is_staff(organization_id) or private.manages_team(team_id)
        or team_id = (select team_id from public.profiles where id = private.uid())))));
create policy create_event on public.calendar_events for insert to authenticated with check (
  created_by = private.uid() and private.can_access_org(organization_id) and (scope = 'personal'
    or private.is_staff(organization_id) or (scope = 'team' and private.manages_team(team_id))));
create policy edit_event on public.calendar_events for update to authenticated
  using (created_by = private.uid()) with check (
  created_by = private.uid() and private.can_access_org(organization_id) and (scope = 'personal'
    or private.is_staff(organization_id) or (scope = 'team' and private.manages_team(team_id))));
create policy delete_event on public.calendar_events for delete to authenticated
  using (created_by = private.uid() and private.can_access_org(organization_id));
create policy read on public.event_attendees for select to authenticated
  using (user_id = private.uid() or private.owns_event(event_id) or private.is_attendee(event_id));
create policy invite on public.event_attendees for insert to authenticated with check (private.owns_event(event_id));
create policy uninvite on public.event_attendees for delete to authenticated using (private.owns_event(event_id));
create policy respond on public.event_attendees for update to authenticated
  using (user_id = private.uid()) with check (user_id = private.uid());

create policy read on public.conversations for select to authenticated using (private.in_conversation(id::text));
create policy read on public.conversation_members for select to authenticated using (private.in_conversation(conversation_id::text));
create policy read on public.messages for select to authenticated using (private.in_conversation(conversation_id::text));
create policy send on public.messages for insert to authenticated with check (
  sender_id = private.uid() and private.in_conversation(conversation_id::text)
  and (attachment_path is null or attachment_path like conversation_id::text || '/%'));

create policy own on public.notifications for all to authenticated
  using (user_id = private.uid()) with check (user_id = private.uid());
create policy read on public.activity_logs for select to authenticated using (private.is_staff(organization_id));

-- ===== Triggers =====
create function private.same_org() returns trigger language plpgsql security definer set search_path = '' as $$
declare org uuid;
begin
  if tg_table_name = 'group_members' then select organization_id into org from public.groups where id = new.group_id;
  else select organization_id into org from public.calendar_events where id = new.event_id; end if;
  if not exists (select 1 from public.profiles where id = new.user_id and organization_id = org) then
    raise exception 'User is not in this company';
  end if;
  return new;
end $$;
create trigger same_org before insert or update on public.group_members for each row execute function private.same_org();
create trigger same_org before insert on public.event_attendees for each row execute function private.same_org();

create function private.sync_group_chat() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'groups' then
    insert into public.conversations (organization_id, is_group, group_id, title)
    values (new.organization_id, true, new.id, new.name)
    on conflict (group_id) do update set title = excluded.title;
  elsif tg_op = 'INSERT' then
    insert into public.conversation_members (conversation_id, user_id)
    select id, new.user_id from public.conversations where group_id = new.group_id on conflict do nothing;
  elsif tg_op = 'DELETE' then
    delete from public.conversation_members m using public.conversations c
    where m.conversation_id = c.id and c.group_id = old.group_id and m.user_id = old.user_id;
  end if;
  return null;
end $$;
create trigger group_chat after insert or update of name on public.groups for each row execute function private.sync_group_chat();
create trigger group_chat after insert or delete on public.group_members for each row execute function private.sync_group_chat();

create function private.notify() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'messages' then
    update public.conversations set last_message_at = new.created_at where id = new.conversation_id;
    insert into public.notifications (organization_id, user_id, title, body, link)
    select c.organization_id, m.user_id, 'New message', left(new.body, 100), '/chat'
    from public.conversation_members m join public.conversations c on c.id = m.conversation_id
    where m.conversation_id = new.conversation_id and m.user_id is distinct from new.sender_id;
  elsif tg_table_name = 'announcements' then
    insert into public.notifications (organization_id, user_id, title, body, link)
    select new.organization_id, id, 'Announcement', new.title, '/announcements'
    from public.profiles where organization_id = new.organization_id and is_active and id is distinct from new.created_by;
  else
    insert into public.notifications (organization_id, user_id, title, body, link)
    select organization_id, new.user_id, 'Meeting invite', title, '/calendar'
    from public.calendar_events where id = new.event_id and created_by <> new.user_id;
  end if;
  return null;
end $$;
create trigger notify after insert on public.messages for each row execute function private.notify();
create trigger notify after insert on public.announcements for each row execute function private.notify();
create trigger notify after insert on public.event_attendees for each row execute function private.notify();

-- ===== Attendance, leave, chat functions =====
create function private.apply_times(log_id uuid) returns public.attendance_logs
language plpgsql security definer set search_path = '' as $$
declare l public.attendance_logs; o public.organizations; local_in time; mins int;
begin
  select * into l from public.attendance_logs where id = log_id;
  select * into o from public.organizations where id = l.organization_id;
  local_in := date_trunc('minute', l.check_in_at at time zone o.timezone)::time;
  l.is_late := local_in > o.shift_start + make_interval(mins => o.grace_minutes);
  l.late_minutes := case when l.is_late then extract(epoch from local_in - o.shift_start)::int / 60 else 0 end;
  if l.check_out_at is not null then
    mins := floor(extract(epoch from l.check_out_at - l.check_in_at) / 60);
    l.working_minutes := mins;
    l.overtime_minutes := greatest(0, mins - (o.full_day_hours * 60)::int);
    l.status := case when mins < o.half_day_hours * 60 then 'absent'
                     when mins < o.full_day_hours * 60 then 'half_day' else 'present' end;
  end if;
  update public.attendance_logs set is_late = l.is_late, late_minutes = l.late_minutes,
    working_minutes = l.working_minutes, overtime_minutes = l.overtime_minutes, status = l.status
  where id = log_id returning * into l;
  return l;
end $$;
revoke execute on function private.apply_times(uuid) from public;

create function public.check_in() returns public.attendance_logs language plpgsql security definer set search_path = '' as $$
declare me uuid := private.uid(); org uuid := private.my_org(); new_id uuid;
begin
  if me is null or org is null then raise exception 'Not allowed'; end if;
  insert into public.attendance_logs (organization_id, user_id, work_date, check_in_at)
  select org, me, (now() at time zone timezone)::date, now() from public.organizations where id = org
  on conflict (user_id, work_date) do nothing returning id into new_id;
  if new_id is null then raise exception 'Already checked in today'; end if;
  return private.apply_times(new_id);
end $$;

create function public.check_out() returns public.attendance_logs language plpgsql security definer set search_path = '' as $$
declare log_id uuid;
begin
  update public.attendance_logs l set check_out_at = now() from public.organizations o
  where o.id = l.organization_id and l.user_id = private.uid() and l.check_out_at is null
    and l.work_date = (now() at time zone o.timezone)::date returning l.id into log_id;
  if log_id is null then raise exception 'No open check-in for today'; end if;
  return private.apply_times(log_id);
end $$;

create function public.review_leave(request_id uuid, approve boolean, comment text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.leave_requests;
begin
  select * into r from public.leave_requests where id = request_id for update;
  if r.id is null or r.status <> 'pending' or not private.can_approve(r.user_id) then raise exception 'Not allowed'; end if;
  update public.leave_requests set status = case when approve then 'approved'::public.leave_status else 'rejected' end,
    reviewed_by = private.uid(), reviewed_at = now(), review_comment = comment where id = r.id;
  insert into public.notifications (organization_id, user_id, title, body, link)
  values (r.organization_id, r.user_id, case when approve then 'Leave approved' else 'Leave rejected' end, comment, '/leaves');
end $$;

create function public.cancel_leave(request_id uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.leave_requests set status = 'cancelled'
  where id = request_id and user_id = private.uid()
    and (status = 'pending' or (status = 'approved' and start_date > current_date));
  if not found then raise exception 'This request cannot be cancelled'; end if;
end $$;

create function public.review_correction(request_id uuid, approve boolean, comment text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.attendance_corrections; log_id uuid;
begin
  select * into r from public.attendance_corrections where id = request_id for update;
  if r.id is null or r.status <> 'pending' or not private.can_approve(r.user_id) then raise exception 'Not allowed'; end if;
  update public.attendance_corrections set status = case when approve then 'approved'::public.leave_status else 'rejected' end,
    reviewed_by = private.uid(), reviewed_at = now(), review_comment = comment where id = r.id;
  if approve then
    if (select (r.requested_check_in at time zone timezone)::date from public.organizations where id = r.organization_id) <> r.work_date
      or r.requested_check_out - r.requested_check_in >= interval '24 hours' or r.requested_check_out > now() then
      raise exception 'Requested times do not match the work date';
    end if;
    insert into public.attendance_logs (organization_id, user_id, work_date, check_in_at, check_out_at)
    values (r.organization_id, r.user_id, r.work_date, r.requested_check_in, r.requested_check_out)
    on conflict (user_id, work_date) do update set check_in_at = excluded.check_in_at, check_out_at = excluded.check_out_at
    returning id into log_id;
    perform private.apply_times(log_id);
  end if;
  insert into public.notifications (organization_id, user_id, title, body, link)
  values (r.organization_id, r.user_id, case when approve then 'Correction approved' else 'Correction rejected' end, comment, '/attendance');
end $$;

create function public.start_direct_chat(other_user uuid) returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid := private.uid(); org uuid := private.my_org(); key text; cid uuid;
begin
  if me is null or org is null or other_user = me or not exists
    (select 1 from public.profiles where id = other_user and organization_id = org and is_active) then
    raise exception 'Not allowed';
  end if;
  key := least(me, other_user)::text || ':' || greatest(me, other_user)::text;
  insert into public.conversations (organization_id, direct_key) values (org, key) on conflict do nothing;
  select id into cid from public.conversations where organization_id = org and direct_key = key;
  insert into public.conversation_members (conversation_id, user_id) values (cid, me), (cid, other_user) on conflict do nothing;
  return cid;
end $$;

create function public.mark_conversation_read(conversation uuid) returns void language sql security definer set search_path = '' as $$
  update public.conversation_members set last_read_at = now()
  where conversation_id = conversation and user_id = private.uid() $$;

revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated, service_role;

-- ===== Storage (private buckets, 10 MB limit) =====
insert into storage.buckets (id, name, public, file_size_limit) values
  ('chat-attachments','chat-attachments',false,10485760),
  ('avatars','avatars',false,10485760),
  ('documents','documents',false,10485760);

create policy t1_chat_read on storage.objects for select to authenticated
  using (bucket_id = 'chat-attachments' and private.in_conversation((storage.foldername(name))[1]));
create policy t1_chat_add on storage.objects for insert to authenticated
  with check (bucket_id = 'chat-attachments' and private.in_conversation((storage.foldername(name))[1]));
create policy t1_avatar_read on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and exists (select 1 from public.profiles p where p.id::text = (storage.foldername(objects.name))[1]));
create policy t1_avatar_own on storage.objects for all to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = private.uid()::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = private.uid()::text);
create policy t1_docs_read on storage.objects for select to authenticated
  using (bucket_id = 'documents' and exists (select 1 from public.organizations o
    where o.id::text = (storage.foldername(objects.name))[1] and private.can_access_org(o.id)
    and ((storage.foldername(objects.name))[2] in ('company', private.uid()::text) or private.is_staff(o.id))));
create policy t1_docs_manage on storage.objects for all to authenticated
  using (bucket_id = 'documents' and exists (select 1 from public.organizations o
    where o.id::text = (storage.foldername(objects.name))[1] and private.is_staff(o.id)))
  with check (bucket_id = 'documents' and exists (select 1 from public.organizations o
    where o.id::text = (storage.foldername(objects.name))[1] and private.is_staff(o.id)));

-- ===== Realtime =====
alter publication supabase_realtime add table public.messages, public.notifications,
  public.conversations, public.conversation_members;
create policy t1_presence_read on realtime.messages for select to authenticated
  using (realtime.topic() = 'org:' || private.my_org()::text);
create policy t1_presence_send on realtime.messages for insert to authenticated
  with check (realtime.topic() = 'org:' || private.my_org()::text);
commit;
