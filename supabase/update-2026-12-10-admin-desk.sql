-- The Watch Calendar · admin desk: moderation, anonymous audience stats, admin code (10 December 2026)

-- 1. Site settings (read by everyone, changed by admins only)
create table if not exists public.site_settings (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.site_settings enable row level security;
drop policy if exists "settings read" on public.site_settings;
create policy "settings read" on public.site_settings for select using (true);
drop policy if exists "settings write" on public.site_settings;
create policy "settings write" on public.site_settings for all using (public.is_admin()) with check (public.is_admin());
grant select on public.site_settings to anon, authenticated;
grant insert, update on public.site_settings to authenticated;
insert into public.site_settings (key, value) values ('moderation', 'true'::jsonb), ('ask_role', 'true'::jsonb)
on conflict (key) do nothing;

-- 2. New listings from visitors wait for approval when moderation is on
create or replace function public.events_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Only requests coming from the website are restricted (not the SQL editor).
  if tg_op = 'INSERT' and coalesce(auth.role(), '') in ('anon', 'authenticated') and not public.is_admin() then
    new.verified     := false;
    new.hidden       := coalesce((select value = 'true'::jsonb from public.site_settings where key = 'moderation'), true);
    new.reviewed     := false;
    new.source       := 'organiser';
    new.submitted_at := now();
    new.updated_on   := current_date;
    new.gallery      := '[]'::jsonb;
    new.image_url    := null;
    new.image_credit := null;
    new.image_alt    := null;
    if new.start_date < current_date - 1 then
      raise exception 'Event dates must be in the future';
    end if;
    -- Anti-spam: limit how many listings can be published by visitors.
    if (select count(*) from public.events where source = 'organiser' and submitted_at > now() - interval '1 hour') >= 20 then
      raise exception 'Too many new listings right now, please try again in an hour';
    end if;
    if (select count(*) from public.events where source = 'organiser' and website = new.website and submitted_at > now() - interval '1 day') >= 5 then
      raise exception 'This website already has several new listings today';
    end if;
  end if;
  if tg_op = 'UPDATE' then
    new.updated_on := current_date;
  end if;
  return new;
end;
$$;

-- The contact of a pending (hidden) listing must still be accepted
create or replace function public.is_fresh_submission(eid text)
returns boolean language sql security definer stable set search_path = public as $$
  select exists (select 1 from public.events e where e.id = eid and e.source = 'organiser' and e.submitted_at > now() - interval '10 minutes');
$$;
grant execute on function public.is_fresh_submission(text) to anon, authenticated;
drop policy if exists "contacts insert" on public.submission_contacts;
create policy "contacts insert" on public.submission_contacts for insert with check (public.is_fresh_submission(event_id));

-- 3. Anonymous audience statistics (no cookies, no IP address, no personal data)
create table if not exists public.visits (
  id       bigint generated always as identity primary key,
  at       timestamptz not null default now(),
  kind     text not null check (kind in ('view', 'out', 'ics', 'save', 'search', 'role')),
  path     text check (char_length(path) <= 200),
  event_id text check (char_length(event_id) <= 160),
  ref      text check (char_length(ref) <= 120),
  device   text check (device in ('mobile', 'tablet', 'desktop')),
  lang     text check (char_length(lang) <= 12),
  tz       text check (char_length(tz) <= 60),
  sid      text check (char_length(sid) <= 40),
  role     text check (role is null or role in ('Brand', 'Retailer', 'Journalist', 'Content creator', 'Organiser', 'Collector', 'Just curious')),
  q        text check (char_length(q) <= 80)
);
create index if not exists visits_at_idx on public.visits (at);
alter table public.visits enable row level security;
drop policy if exists "visits insert" on public.visits;
create policy "visits insert" on public.visits for insert with check (true);
drop policy if exists "visits read" on public.visits;
create policy "visits read" on public.visits for select using (public.is_admin());
grant insert on public.visits to anon, authenticated;
grant select on public.visits to authenticated;

create or replace function public.visits_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.at := now();
  -- silently drop floods from a single browser session
  if new.sid is not null and (select count(*) from public.visits where sid = new.sid and at > now() - interval '1 minute') >= 40 then
    return null;
  end if;
  return new;
end;
$$;
drop trigger if exists visits_guard on public.visits;
create trigger visits_guard before insert on public.visits for each row execute function public.visits_guard();

-- Aggregated figures for the admin desk
create or replace function public.admin_stats(days int default 30)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  since timestamptz := now() - make_interval(days => greatest(1, least(days, 365)));
  r jsonb;
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  with v as (select * from public.visits where at >= since)
  select jsonb_build_object(
    'views',       (select count(*) from v where kind = 'view'),
    'visitors',    (select count(distinct sid) from v where kind = 'view'),
    'event_views', (select count(*) from v where kind = 'view' and event_id is not null),
    'outs',        (select count(*) from v where kind = 'out'),
    'ics',         (select count(*) from v where kind = 'ics'),
    'saves',       (select count(*) from v where kind = 'save'),
    'by_day',  (select coalesce(jsonb_agg(jsonb_build_object('d', d, 'v', n, 'u', u) order by d), '[]') from (select (at at time zone 'Europe/Zurich')::date d, count(*) n, count(distinct sid) u from v where kind = 'view' group by 1) x),
    'events',  (select coalesce(jsonb_agg(jsonb_build_object('id', event_id, 'v', vw, 'o', o, 'c', c, 's', s) order by vw desc), '[]') from (select event_id, count(*) filter (where kind = 'view') vw, count(*) filter (where kind = 'out') o, count(*) filter (where kind = 'ics') c, count(*) filter (where kind = 'save') s from v where event_id is not null group by 1 order by 2 desc limit 20) x),
    'pages',   (select coalesce(jsonb_agg(jsonb_build_object('k', path, 'n', n) order by n desc), '[]') from (select path, count(*) n from v where kind = 'view' and event_id is null group by 1 order by 2 desc limit 10) x),
    'refs',    (select coalesce(jsonb_agg(jsonb_build_object('k', ref, 'n', n) order by n desc), '[]') from (select coalesce(nullif(ref, ''), 'Direct') ref, count(distinct sid) n from v where kind = 'view' group by 1 order by 2 desc limit 10) x),
    'devices', (select coalesce(jsonb_agg(jsonb_build_object('k', device, 'n', n) order by n desc), '[]') from (select coalesce(device, 'desktop') device, count(distinct sid) n from v where kind = 'view' group by 1) x),
    'langs',   (select coalesce(jsonb_agg(jsonb_build_object('k', lang, 'n', n) order by n desc), '[]') from (select coalesce(lang, '?') lang, count(distinct sid) n from v where kind = 'view' group by 1 order by 2 desc limit 8) x),
    'zones',   (select coalesce(jsonb_agg(jsonb_build_object('k', tz, 'n', n) order by n desc), '[]') from (select coalesce(tz, '?') tz, count(distinct sid) n from v where kind = 'view' group by 1 order by 2 desc limit 12) x),
    'roles',   (select coalesce(jsonb_agg(jsonb_build_object('k', role, 'n', n) order by n desc), '[]') from (select role, count(distinct sid) n from v where role is not null group by 1) x),
    'searches',(select coalesce(jsonb_agg(jsonb_build_object('k', q, 'n', n) order by n desc), '[]') from (select lower(q) q, count(*) n from v where kind = 'search' and q is not null group by 1 order by 2 desc limit 15) x)
  ) into r;
  return r;
end;
$$;
revoke all on function public.admin_stats(int) from public, anon;
grant execute on function public.admin_stats(int) to authenticated;
