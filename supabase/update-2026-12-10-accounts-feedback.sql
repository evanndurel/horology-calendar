-- The Watch Calendar · real member accounts, organiser space and feedback (10 December 2026)
-- Sign-in is handled by Supabase Auth (email link). Replaces the old draft in accounts.sql.

-- 1. Member profiles
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  first_name  text not null check (char_length(first_name) between 1 and 80),
  last_name   text check (char_length(last_name) <= 80),
  role        text check (role in ('brand', 'retailer', 'journalist', 'creator', 'organiser', 'lover')),
  country     text check (char_length(country) <= 8),
  interests   text[] not null default '{}',
  newsletter  boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
alter table public.profiles enable row level security;
drop policy if exists "profiles own read" on public.profiles;
create policy "profiles own read" on public.profiles for select using (auth.uid() = id or public.is_admin());
drop policy if exists "profiles own insert" on public.profiles;
create policy "profiles own insert" on public.profiles for insert with check (auth.uid() = id);
drop policy if exists "profiles own update" on public.profiles;
create policy "profiles own update" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);
grant select, insert, update on public.profiles to authenticated;

-- 2. Saved events ("My agenda")
create table if not exists public.saved_events (
  user_id    uuid not null references auth.users (id) on delete cascade,
  event_id   text not null references public.events (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, event_id)
);
alter table public.saved_events enable row level security;
drop policy if exists "saves own read" on public.saved_events;
create policy "saves own read" on public.saved_events for select using (auth.uid() = user_id or public.is_admin());
drop policy if exists "saves own insert" on public.saved_events;
create policy "saves own insert" on public.saved_events for insert with check (auth.uid() = user_id);
drop policy if exists "saves own delete" on public.saved_events;
create policy "saves own delete" on public.saved_events for delete using (auth.uid() = user_id);
grant select, insert, delete on public.saved_events to authenticated;

-- 3. Organisers: who manages which listing, and requests to manage one
create table if not exists public.event_owners (
  user_id    uuid not null references auth.users (id) on delete cascade,
  event_id   text not null references public.events (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, event_id)
);
alter table public.event_owners enable row level security;
drop policy if exists "owners read" on public.event_owners;
create policy "owners read" on public.event_owners for select using (auth.uid() = user_id or public.is_admin());
drop policy if exists "owners admin write" on public.event_owners;
create policy "owners admin write" on public.event_owners for all using (public.is_admin()) with check (public.is_admin());
grant select, insert, delete on public.event_owners to authenticated;

create table if not exists public.event_claims (
  id         bigint generated always as identity primary key,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  event_id   text not null references public.events (id) on delete cascade,
  message    text check (char_length(message) <= 500),
  status     text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  unique (user_id, event_id)
);
alter table public.event_claims enable row level security;
drop policy if exists "claims own insert" on public.event_claims;
create policy "claims own insert" on public.event_claims for insert with check (auth.uid() = user_id and status = 'pending');
drop policy if exists "claims read" on public.event_claims;
create policy "claims read" on public.event_claims for select using (auth.uid() = user_id or public.is_admin());
drop policy if exists "claims admin update" on public.event_claims;
create policy "claims admin update" on public.event_claims for update using (public.is_admin()) with check (public.is_admin());
grant select, insert, update on public.event_claims to authenticated;

create or replace function public.is_owner(eid text)
returns boolean language sql security definer stable set search_path = public as $$
  select auth.uid() is not null and exists (select 1 from public.event_owners o where o.event_id = eid and o.user_id = auth.uid());
$$;
grant execute on function public.is_owner(text) to anon, authenticated;

-- Owners can read their hidden or pending listings and edit them
drop policy if exists "events read" on public.events;
create policy "events read" on public.events for select using (hidden = false or public.is_admin() or public.is_owner(id));
drop policy if exists "events update" on public.events;
create policy "events update" on public.events for update using (public.is_admin() or public.is_owner(id)) with check (public.is_admin() or public.is_owner(id));

-- What an owner may not change (status, place, moderation fields)
create or replace function public.events_owner_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if coalesce(auth.role(), '') in ('anon', 'authenticated') and not public.is_admin() then
    new.id := old.id; new.verified := old.verified; new.reviewed := old.reviewed; new.source := old.source; new.submitted_at := old.submitted_at;
    new.city := old.city; new.city_label := old.city_label; new.country := old.country; new.country_code := old.country_code; new.lat := old.lat; new.lon := old.lon;
    -- a listing waiting for approval stays hidden until the team approves it
    if old.reviewed = false and old.hidden = true then new.hidden := true; end if;
  end if;
  return new;
end;
$$;
drop trigger if exists events_owner_guard on public.events;
create trigger events_owner_guard before update on public.events for each row execute function public.events_owner_guard();

-- A signed-in member who adds an event manages it automatically
create or replace function public.events_auto_owner()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and new.source = 'organiser' then
    insert into public.event_owners (user_id, event_id) values (auth.uid(), new.id) on conflict do nothing;
  end if;
  return null;
end;
$$;
drop trigger if exists events_auto_owner on public.events;
create trigger events_auto_owner after insert on public.events for each row execute function public.events_auto_owner();

-- Members can delete their account (and all their data)
create or replace function public.delete_me()
returns void language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if public.is_admin() then raise exception 'admin accounts cannot be deleted here'; end if;
  delete from auth.users where id = auth.uid();
end;
$$;
revoke all on function public.delete_me() from public, anon;
grant execute on function public.delete_me() to authenticated;

-- Members for the admin desk (emails included, admins only)
create or replace function public.admin_members()
returns table (id uuid, email text, first_name text, last_name text, role text, country text, interests text[], newsletter boolean, created_at timestamptz, last_sign_in_at timestamptz, saves bigint, owns bigint)
language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  return query
    select u.id, u.email::text, p.first_name, p.last_name, p.role, p.country, p.interests, p.newsletter, coalesce(p.created_at, u.created_at), u.last_sign_in_at,
      (select count(*) from public.saved_events s where s.user_id = u.id), (select count(*) from public.event_owners o where o.user_id = u.id)
    from auth.users u left join public.profiles p on p.id = u.id
    where not exists (select 1 from public.admins a where a.user_id = u.id)
    order by u.created_at desc;
end;
$$;
revoke all on function public.admin_members() from public, anon;
grant execute on function public.admin_members() to authenticated;

-- 4. Photos uploaded by organisers
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('event-photos', 'event-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
drop policy if exists "event photos read" on storage.objects;
create policy "event photos read" on storage.objects for select using (bucket_id = 'event-photos');
drop policy if exists "event photos write" on storage.objects;
create policy "event photos write" on storage.objects for insert to authenticated with check (bucket_id = 'event-photos' and (public.is_admin() or public.is_owner((storage.foldername(name))[1])));
drop policy if exists "event photos delete" on storage.objects;
create policy "event photos delete" on storage.objects for delete to authenticated using (bucket_id = 'event-photos' and (public.is_admin() or public.is_owner((storage.foldername(name))[1])));

-- 5. Feedback from visitors
create table if not exists public.feedback (
  id      bigint generated always as identity primary key,
  at      timestamptz not null default now(),
  kind    text not null check (kind in ('idea', 'problem', 'missing', 'other')),
  message text not null check (char_length(message) between 3 and 2000),
  email   text check (email is null or (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 200)),
  page    text check (char_length(page) <= 200),
  sid     text check (char_length(sid) <= 40),
  status  text not null default 'new' check (status in ('new', 'done', 'archived')),
  note    text check (char_length(note) <= 1000)
);
alter table public.feedback enable row level security;
drop policy if exists "feedback insert" on public.feedback;
create policy "feedback insert" on public.feedback for insert with check (status = 'new' and note is null);
drop policy if exists "feedback admin read" on public.feedback;
create policy "feedback admin read" on public.feedback for select using (public.is_admin());
drop policy if exists "feedback admin update" on public.feedback;
create policy "feedback admin update" on public.feedback for update using (public.is_admin()) with check (public.is_admin());
drop policy if exists "feedback admin delete" on public.feedback;
create policy "feedback admin delete" on public.feedback for delete using (public.is_admin());
grant insert on public.feedback to anon, authenticated;
grant select, update, delete on public.feedback to authenticated;

create or replace function public.feedback_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.at := now();
  if (select count(*) from public.feedback where at > now() - interval '1 hour' and (sid = new.sid or new.sid is null)) >= 10 then
    raise exception 'Thank you! You have sent a lot of messages: please try again a little later.';
  end if;
  return new;
end;
$$;
drop trigger if exists feedback_guard on public.feedback;
create trigger feedback_guard before insert on public.feedback for each row execute function public.feedback_guard();
