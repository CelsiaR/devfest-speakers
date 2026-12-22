-- DevFest Madurai 2026 · Speaker Kit — Supabase setup
-- Paste this whole file into Supabase → SQL Editor → "Run". Safe to run more than once.
-- 1) CHANGE THE PASSCODE on the line marked  <<< CHANGE ME  before running.

-- Tables ---------------------------------------------------------------
create table if not exists public.feedback (
  id bigint generated always as identity primary key,
  ts timestamptz not null default now(),
  "speakerId" text not null,
  "speakerName" text,
  overall int,
  care int,
  again text,
  comment text,
  improve text,
  consent boolean,
  "videoPath" text
);
create table if not exists public.events (
  id bigint generated always as identity primary key,
  ts timestamptz not null default now(),
  "speakerId" text not null,
  event text,
  channel text,
  count int
);
create table if not exists public.admin_config (pass text not null);

-- Security: speakers can only ADD rows; nobody can read them through the public key
alter table public.feedback enable row level security;
alter table public.events enable row level security;
alter table public.admin_config enable row level security;   -- no policies = fully private

drop policy if exists "speakers add feedback" on public.feedback;
create policy "speakers add feedback" on public.feedback for insert to anon
  with check (char_length("speakerId") < 80 and overall between 1 and 5
              and coalesce(char_length(comment),0) < 4000 and coalesce(char_length(improve),0) < 4000);
drop policy if exists "speakers add events" on public.events;
create policy "speakers add events" on public.events for insert to anon
  with check (char_length("speakerId") < 80 and char_length(coalesce(event,'')) < 30);

-- Admin passcode ------------------------------------------------------
delete from public.admin_config;
insert into public.admin_config (pass) values ('devfest-admin-2026');   -- <<< CHANGE ME

-- Dashboard reads everything only with the right passcode
create or replace function public.admin_list(p_pass text)
returns json language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.admin_config where pass = p_pass) then
    return json_build_object('ok', false, 'error', 'Wrong passcode');
  end if;
  return json_build_object(
    'ok', true,
    'feedback', (select coalesce(json_agg(f order by f.ts), '[]'::json) from public.feedback f),
    'events',   (select coalesce(json_agg(e order by e.ts), '[]'::json) from public.events e)
  );
end $$;
revoke all on function public.admin_list(text) from public;
grant execute on function public.admin_list(text) to anon;

-- Video testimonials (max 50 MB each). Files get random names, so links can't be guessed.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('videos', 'videos', true, 52428800, array['video/webm','video/mp4','video/quicktime'])
on conflict (id) do nothing;
drop policy if exists "speakers upload videos" on storage.objects;
create policy "speakers upload videos" on storage.objects for insert to anon
  with check (bucket_id = 'videos');
