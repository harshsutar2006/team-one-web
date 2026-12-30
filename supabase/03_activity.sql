-- Run once. Records changes made by signed-in users. Employee changes are logged by the app.
create function private.log_change() returns trigger language plpgsql security definer set search_path = '' as $$
declare r jsonb := to_jsonb(case when tg_op = 'DELETE' then old else new end);
begin
  if auth.uid() is not null and exists (select 1 from public.organizations where id = (r->>'organization_id')::uuid) then
    insert into public.activity_logs (organization_id, actor_id, action, entity, entity_id)
    values ((r->>'organization_id')::uuid, auth.uid(), lower(tg_op), tg_table_name, (r->>'id')::uuid);
  end if;
  return null;
end $$;

do $$
declare t text;
begin
  foreach t in array array['departments','designations','teams','holidays','announcements','groups',
    'leave_requests','attendance_corrections','leave_balances'] loop
    execute format('create trigger log_change after insert or update or delete on public.%I for each row execute function private.log_change()', t);
  end loop;
end $$;
