-- Run once after 02_security.sql. Safe to run again.
insert into public.organizations (name, slug) values
  ('Team One Demo', 'team-one-demo'), ('Second Company', 'second-company')
on conflict (slug) do nothing;

insert into public.departments (organization_id, name)
select o.id, d from public.organizations o, unnest(array['Engineering','Human Resources','Operations']) d
where o.slug in ('team-one-demo','second-company') on conflict do nothing;

insert into public.designations (organization_id, title)
select o.id, t from public.organizations o, unnest(array['Manager','Developer','HR Executive','Administrator']) t
where o.slug in ('team-one-demo','second-company') on conflict do nothing;

insert into public.teams (organization_id, department_id, name)
select organization_id, id, 'Core Team' from public.departments
where name = 'Engineering' on conflict do nothing;

insert into public.holidays (organization_id, holiday_date, name)
select o.id, h.d, h.n from public.organizations o,
  (values (date '2027-01-26','Republic Day'), (date '2027-08-15','Independence Day'),
          (date '2027-10-02','Gandhi Jayanti')) h(d, n)
on conflict do nothing;
