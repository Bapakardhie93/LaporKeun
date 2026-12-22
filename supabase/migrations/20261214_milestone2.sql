-- LaporKeun Milestone 2
-- Run this migration in the Supabase SQL editor before enabling production sync.

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  client_id text not null unique,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  category text not null check (category in (
    'Jalan berlubang',
    'Jalan rusak',
    'Banjir',
    'Tanah longsor',
    'Infrastruktur umum rusak'
  )),
  description text not null check (char_length(description) between 1 and 400),
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  hazard text not null check (hazard in ('Rendah', 'Sedang', 'Tinggi')),
  status text not null default 'Baru' check (status in ('Baru', 'Dalam penanganan', 'Selesai')),
  reported_at timestamptz not null,
  photo_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists reports_user_id_updated_at_idx
  on public.reports (user_id, updated_at desc);

-- Tables created from the SQL editor may not inherit PostgREST grants.
-- RLS below still restricts every row to the authenticated owner.
grant usage on schema public to authenticated;
grant select, insert, update, delete on table public.reports to authenticated;

alter table public.reports enable row level security;

drop policy if exists "reports_select_own" on public.reports;
create policy "reports_select_own" on public.reports
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "reports_insert_own" on public.reports;
create policy "reports_insert_own" on public.reports
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "reports_update_own" on public.reports;
create policy "reports_update_own" on public.reports
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "reports_delete_own" on public.reports;
create policy "reports_delete_own" on public.reports
  for delete to authenticated using (auth.uid() = user_id);

insert into storage.buckets (id, name, public)
values ('report-photos', 'report-photos', false)
on conflict (id) do update set public = excluded.public;

drop policy if exists "report_photos_select_own" on storage.objects;
create policy "report_photos_select_own" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'report-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "report_photos_insert_own" on storage.objects;
create policy "report_photos_insert_own" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'report-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "report_photos_update_own" on storage.objects;
create policy "report_photos_update_own" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'report-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'report-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "report_photos_delete_own" on storage.objects;
create policy "report_photos_delete_own" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'report-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Milestone 3 operational access. Add staff user IDs from the SQL editor.
create table if not exists public.staff_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.staff_users enable row level security;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.staff_users where user_id = auth.uid()
  );
$$;

revoke all on function public.is_staff() from public;
grant execute on function public.is_staff() to authenticated;
grant usage on schema public to authenticated;
grant select on table public.staff_users to authenticated;

drop policy if exists "reports_select_own" on public.reports;
create policy "reports_select_own" on public.reports
  for select to authenticated
  using (auth.uid() = user_id or public.is_staff());

create table if not exists public.report_status_history (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports(id) on delete cascade,
  client_id text not null,
  status text not null check (status in ('Baru', 'Dalam penanganan', 'Selesai')),
  changed_by uuid not null references auth.users(id) on delete cascade,
  changed_at timestamptz not null default now()
);

create index if not exists report_status_history_client_id_idx
  on public.report_status_history (client_id, changed_at desc);

alter table public.report_status_history enable row level security;
grant select on table public.report_status_history to authenticated;

drop policy if exists "report_status_history_select" on public.report_status_history;
create policy "report_status_history_select" on public.report_status_history
  for select to authenticated
  using (
    public.is_staff()
    or exists (
      select 1 from public.reports
      where reports.id = report_status_history.report_id
        and reports.user_id = auth.uid()
    )
  );

create or replace function public.record_report_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' or old.status is distinct from new.status then
    insert into public.report_status_history (report_id, client_id, status, changed_by)
    values (new.id, new.client_id, new.status, auth.uid());
  end if;
  return new;
end;
$$;

drop trigger if exists reports_status_history_trigger on public.reports;
create trigger reports_status_history_trigger
  after insert or update of status on public.reports
  for each row execute function public.record_report_status();

create or replace function public.staff_update_report_status(
  p_client_id text,
  p_status text
)
returns public.reports
language plpgsql
security definer
set search_path = public
as $$
declare
  updated_report public.reports;
begin
  if not public.is_staff() then
    raise exception 'staff_access_required';
  end if;

  update public.reports
  set status = p_status,
      updated_at = now()
  where client_id = p_client_id
  returning * into updated_report;

  if updated_report.id is null then
    raise exception 'report_not_found';
  end if;
  return updated_report;
end;
$$;

revoke all on function public.staff_update_report_status(text, text) from public;
grant execute on function public.staff_update_report_status(text, text) to authenticated;
