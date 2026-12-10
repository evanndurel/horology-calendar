-- The Watch Calendar · notes from the session with Derek (10 December 2026)
-- New listing fields, brands, change history, sensitive changes reviewed by the team, photos in the public form.

-- 1. New fields
alter table public.events add column if not exists address text check (address is null or char_length(address) <= 300);
alter table public.events add column if not exists domain text check (domain is null or domain in ('watches', 'jewellery', 'both'));
alter table public.events add column if not exists fee_amount numeric(10, 2) check (fee_amount is null or fee_amount >= 0);
alter table public.events add column if not exists fee_currency text check (fee_currency is null or fee_currency ~ '^[A-Z]{3}$');
alter table public.events add column if not exists press_info text check (press_info is null or char_length(press_info) <= 600);
alter table public.events add column if not exists brands text[] not null default '{}' check (cardinality(brands) <= 400);
alter table public.events add column if not exists pending_change jsonb;
update public.events set domain = case when type = 'jewel' then 'both' else 'watches' end where domain is null;

alter table public.submission_contacts drop constraint if exists submission_contacts_role_check;
alter table public.submission_contacts add constraint submission_contacts_role_check
  check (role is null or role in ('Brand', 'Retailer', 'Journalist', 'Content creator', 'Organiser', 'Agency', 'Collector', 'Other'));

insert into public.site_settings (key, value) values ('require_account', 'false'::jsonb) on conflict (key) do nothing;

-- 2. Visitors' submissions: photos are accepted only from our own storage (pending/ folder)
create or replace function public.events_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare pfx text := 'https://bcaykwqjhkbonfxsalqg.supabase.co/storage/v1/object/public/event-photos/pending/';
begin
  if tg_op = 'INSERT' and coalesce(auth.role(), '') in ('anon', 'authenticated') and not public.is_admin() then
    if coalesce((select value = 'true'::jsonb from public.site_settings where key = 'require_account'), false) and auth.uid() is null then
      raise exception 'Please sign in to add an event';
    end if;
    new.verified       := false;
    new.hidden         := coalesce((select value = 'true'::jsonb from public.site_settings where key = 'moderation'), true);
    new.reviewed       := false;
    new.source         := 'organiser';
    new.submitted_at   := now();
    new.updated_on     := current_date;
    new.pending_change := null;
    if new.image_url is not null and new.image_url not like pfx || '%' then new.image_url := null; new.image_credit := null; end if;
    if exists (select 1 from jsonb_array_elements(coalesce(new.gallery, '[]'::jsonb)) g where coalesce(g->>'src', '') not like pfx || '%') then new.gallery := '[]'::jsonb; end if;
    if jsonb_array_length(coalesce(new.gallery, '[]'::jsonb)) > 6 then new.gallery := '[]'::jsonb; end if;
    if new.start_date < current_date - 1 then
      raise exception 'Event dates must be in the future';
    end if;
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

drop policy if exists "event photos pending upload" on storage.objects;
create policy "event photos pending upload" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'event-photos' and (storage.foldername(name))[1] = 'pending');

-- 3. Organisers: sensitive changes wait for the team (official website, name, dates, press links)
create or replace function public.events_owner_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare pend jsonb := coalesce(old.pending_change, '{}'::jsonb);
begin
  if coalesce(auth.role(), '') in ('anon', 'authenticated') and not public.is_admin() then
    new.id := old.id; new.verified := old.verified; new.reviewed := old.reviewed; new.source := old.source; new.submitted_at := old.submitted_at;
    new.city := old.city; new.city_label := old.city_label; new.country := old.country; new.country_code := old.country_code; new.lat := old.lat; new.lon := old.lon;
    if old.reviewed = false and old.hidden = true then
      new.hidden := true; -- still waiting for approval: the organiser may edit freely, the team reviews it all anyway
      new.pending_change := null;
      return new;
    end if;
    if new.website is distinct from old.website then pend := pend || jsonb_build_object('website', new.website); new.website := old.website; end if;
    if new.name is distinct from old.name then pend := pend || jsonb_build_object('name', new.name); new.name := old.name; end if;
    if new.start_date is distinct from old.start_date then pend := pend || jsonb_build_object('start_date', new.start_date); new.start_date := old.start_date; end if;
    if new.end_date is distinct from old.end_date then pend := pend || jsonb_build_object('end_date', new.end_date); new.end_date := old.end_date; end if;
    if new.press_url is distinct from old.press_url then pend := pend || jsonb_build_object('press_url', new.press_url); new.press_url := old.press_url; end if;
    if new.press_email is distinct from old.press_email then pend := pend || jsonb_build_object('press_email', new.press_email); new.press_email := old.press_email; end if;
    new.pending_change := nullif(pend, '{}'::jsonb);
  end if;
  return new;
end;
$$;

-- 4. Change history (who changed what, with the previous values, so the team can undo)
create table if not exists public.event_changes (
  id         bigint generated always as identity primary key,
  event_id   text not null,
  at         timestamptz not null default now(),
  user_id    uuid,
  by_admin   boolean not null default false,
  fields     text[] not null,
  before     jsonb not null,
  after      jsonb not null
);
create index if not exists event_changes_event_idx on public.event_changes (event_id, at desc);
alter table public.event_changes enable row level security;
drop policy if exists "changes admin read" on public.event_changes;
create policy "changes admin read" on public.event_changes for select using (public.is_admin());
grant select on public.event_changes to authenticated;

create or replace function public.events_log_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare o jsonb := to_jsonb(old) - 'updated_on'; n jsonb := to_jsonb(new) - 'updated_on'; k text; f text[] := '{}'; b jsonb := '{}'; a jsonb := '{}';
begin
  for k in select jsonb_object_keys(n) loop
    if (o -> k) is distinct from (n -> k) then f := f || k; b := b || jsonb_build_object(k, o -> k); a := a || jsonb_build_object(k, n -> k); end if;
  end loop;
  if cardinality(f) > 0 then
    insert into public.event_changes (event_id, user_id, by_admin, fields, before, after) values (new.id, auth.uid(), coalesce(public.is_admin(), false), f, b, a);
  end if;
  return null;
end;
$$;
drop trigger if exists events_log_change on public.events;
create trigger events_log_change after update on public.events for each row execute function public.events_log_change();
