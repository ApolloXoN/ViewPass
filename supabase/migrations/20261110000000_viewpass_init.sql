-- =====================================================================
-- ViewPass v0.1: schema, security and API
--
-- Tables live in a private schema ("viewpass") that the Data API does not
-- expose. The app reads and writes only through the public.vp_* functions
-- below. Every one of them checks two things:
--
--   1. the caller is the ViewPass server (p_key, checked against a hash
--      stored in viewpass.settings), and
--   2. for agent functions, a valid sign-in session (p_session).
--
-- ViewPass keeps its own agent accounts and sessions. It does not use
-- Supabase Auth, so it adds no users to auth.users and its agents get no
-- access to anything else in the project.
--
-- Nothing outside viewpass.* and public.vp_* is created or changed, so this
-- can run in a project that also hosts another app.
--
-- After the first run, register the server key (see README):
--   insert into viewpass.settings (key, value)
--   values ('server_key_sha256', '<sha256 hex of VIEWPASS_SERVER_KEY>')
--   on conflict (key) do update set value = excluded.value;
--
-- To remove everything:
--   drop schema viewpass cascade;
--   and drop the public.vp_* functions.
-- =====================================================================

create schema if not exists viewpass;
revoke all on schema viewpass from public, anon, authenticated;

-- Password hashing (bcrypt). Already installed on Supabase.
create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------
-- Small helpers
-- ---------------------------------------------------------------------

-- 12 characters, letters and digits, about 71 bits of randomness.
create or replace function viewpass.gen_token() returns text
language sql volatile set search_path = ''
as $$
  select substr(
    translate(
      encode(sha256(convert_to(gen_random_uuid()::text || gen_random_uuid()::text, 'utf8')), 'base64'),
      '+/=', ''),
    1, 12);
$$;

create or replace function viewpass.sha(p_text text) returns text
language sql immutable set search_path = ''
as $$ select encode(sha256(convert_to(coalesce(p_text, ''), 'utf8')), 'hex') $$;

create or replace function viewpass.clean(p_text text, p_max integer) returns text
language sql immutable set search_path = ''
as $$ select left(btrim(coalesce(p_text, '')), p_max) $$;

create or replace function viewpass.clean_phone(p_text text) returns text
language sql immutable set search_path = ''
as $$ select left(regexp_replace(coalesce(p_text, ''), '[^0-9]', '', 'g'), 15) $$;

create or replace function viewpass.clean_url(p_text text) returns text
language plpgsql immutable set search_path = ''
as $$
declare
  v text := btrim(coalesce(p_text, ''));
begin
  if v = '' then
    return '';
  end if;
  if v !~* '^https?://[^\s]+$' or length(v) > 600 then
    raise exception 'Links must start with https:// and contain no spaces' using errcode = 'P0001';
  end if;
  return v;
end $$;

-- ---------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------

create table if not exists viewpass.settings (
  key    text primary key,
  value  text not null
);

create table if not exists viewpass.agents (
  id             uuid primary key default gen_random_uuid(),
  phone          text not null unique,      -- digits only, with country code: 971501234567. Also the sign-in name.
  password_hash  text not null,             -- bcrypt
  full_name      text not null,
  brokerage      text not null default '',
  brn            text not null default '',  -- RERA broker registration number
  email          text not null default '',
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create table if not exists viewpass.sessions (
  token_hash  text primary key,             -- sha256 of the session token; the token itself is never stored
  agent_id    uuid not null references viewpass.agents (id) on delete cascade,
  created_at  timestamptz not null default now(),
  seen_at     timestamptz not null default now(),
  expires_at  timestamptz not null
);
create index if not exists sessions_agent_idx on viewpass.sessions (agent_id);

-- Failed sign-ins and sign-ups, counted per phone number and per network.
create table if not exists viewpass.throttle (
  bucket  text not null,
  at      timestamptz not null default now()
);
create index if not exists throttle_bucket_idx on viewpass.throttle (bucket, at);
create index if not exists throttle_at_idx on viewpass.throttle (at);

create table if not exists viewpass.properties (
  id             uuid primary key default gen_random_uuid(),
  agent_id       uuid not null references viewpass.agents (id) on delete cascade,
  title          text not null,             -- building or project: "Burj Vista Tower 1"
  area           text not null default '',  -- community: "Downtown Dubai"
  unit           text not null default '',  -- "Apt 2304"
  details        text not null default '',  -- one line the client will recognise: "2 bed, Burj view"
  maps_url       text not null default '',  -- the agent's own pin link
  lat            double precision,
  lng            double precision,
  listing_url    text not null default '',
  meeting_point  text not null default '',
  parking        text not null default '',
  access_notes   text not null default '',
  bring_id       boolean not null default false,
  archived       boolean not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists properties_agent_idx
  on viewpass.properties (agent_id, archived, updated_at desc);

create table if not exists viewpass.viewings (
  id                uuid primary key default gen_random_uuid(),
  agent_id          uuid not null references viewpass.agents (id) on delete cascade,
  property_id       uuid not null references viewpass.properties (id) on delete cascade,
  token             text not null unique default viewpass.gen_token(),
  client_name       text not null,
  client_phone      text not null default '',
  client_type       text not null default 'buyer'
                    check (client_type in ('buyer', 'tenant')),
  lang              text not null default 'en'
                    check (lang in ('en', 'ar', 'ru')),
  starts_at         timestamptz not null,
  duration_min      integer not null default 30
                    check (duration_min between 5 and 480),
  note              text not null default '',
  status            text not null default 'scheduled'
                    check (status in ('scheduled', 'confirmed', 'reschedule_requested',
                                      'cancelled', 'completed', 'no_show')),
  confirmed_at      timestamptz,
  reschedule_note   text not null default '',
  late_minutes      integer,
  arrived_at        timestamptz,
  cancelled_by      text check (cancelled_by in ('client', 'agent')),
  cancel_reason     text not null default '',
  feedback_rating   text check (feedback_rating in ('interested', 'maybe', 'not_interested')),
  feedback_comment  text not null default '',
  feedback_at       timestamptz,
  first_opened_at   timestamptz,
  last_opened_at    timestamptz,
  open_count        integer not null default 0,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index if not exists viewings_agent_time_idx
  on viewpass.viewings (agent_id, starts_at);

create table if not exists viewpass.viewing_events (
  id          bigint generated always as identity primary key,
  viewing_id  uuid not null references viewpass.viewings (id) on delete cascade,
  actor       text not null check (actor in ('agent', 'client')),
  type        text not null,
  detail      text not null default '',
  created_at  timestamptz not null default now()
);
create index if not exists viewing_events_viewing_idx
  on viewpass.viewing_events (viewing_id, id);

-- Deny by default. No policies on purpose: nothing reads these tables
-- directly, only the functions below (which run as the table owner).
alter table viewpass.settings       enable row level security;
alter table viewpass.agents         enable row level security;
alter table viewpass.sessions       enable row level security;
alter table viewpass.throttle       enable row level security;
alter table viewpass.properties     enable row level security;
alter table viewpass.viewings       enable row level security;
alter table viewpass.viewing_events enable row level security;
revoke all on all tables in schema viewpass from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Internal functions (not reachable from the API)
-- ---------------------------------------------------------------------

-- Every API call starts here: is this the ViewPass server?
create or replace function viewpass.require_server(p_key text) returns void
language plpgsql stable set search_path = ''
as $$
declare
  v_hash text;
begin
  select value into v_hash from viewpass.settings where key = 'server_key_sha256';
  if v_hash is null then
    raise exception 'ViewPass is not set up yet: the server key is missing' using errcode = '42501';
  end if;
  if coalesce(length(p_key), 0) < 32 or viewpass.sha(p_key) <> v_hash then
    raise exception 'Server key rejected' using errcode = '42501';
  end if;
end $$;

-- Agent calls: the server, plus a live session. Sessions slide: each day of
-- use pushes the expiry out to 90 days.
create or replace function viewpass.require_agent(p_key text, p_session text) returns uuid
language plpgsql volatile set search_path = ''
as $$
declare
  v_hash  text := viewpass.sha(p_session);
  v_agent uuid;
  v_seen  timestamptz;
begin
  perform viewpass.require_server(p_key);
  if coalesce(length(p_session), 0) < 40 then
    raise exception 'Sign in to continue' using errcode = '28000';
  end if;
  select agent_id, seen_at into v_agent, v_seen
  from viewpass.sessions
  where token_hash = v_hash and expires_at > now();
  if v_agent is null then
    raise exception 'Sign in to continue' using errcode = '28000';
  end if;
  if v_seen < now() - interval '1 hour' then
    update viewpass.sessions
    set seen_at = now(), expires_at = now() + interval '90 days'
    where token_hash = v_hash;
  end if;
  return v_agent;
end $$;

create or replace function viewpass.start_session(p_agent uuid) returns text
language plpgsql volatile set search_path = ''
as $$
declare
  v_token text := encode(sha256(convert_to(
    gen_random_uuid()::text || gen_random_uuid()::text || gen_random_uuid()::text, 'utf8')), 'hex');
begin
  delete from viewpass.sessions where agent_id = p_agent and expires_at < now();
  insert into viewpass.sessions (token_hash, agent_id, expires_at)
  values (viewpass.sha(v_token), p_agent, now() + interval '90 days');
  return v_token;
end $$;

create or replace function viewpass.throttled(p_bucket text, p_limit integer, p_minutes integer) returns boolean
language sql stable set search_path = ''
as $$
  select count(*) >= p_limit
  from viewpass.throttle
  where bucket = left(p_bucket, 120)
    and at > now() - make_interval(mins => p_minutes);
$$;

create or replace function viewpass.note_attempt(p_bucket text) returns void
language plpgsql volatile set search_path = ''
as $$
begin
  insert into viewpass.throttle (bucket) values (left(p_bucket, 120));
  delete from viewpass.throttle where at < now() - interval '1 day';
end $$;

-- One viewing's activity log is capped so a leaked link cannot flood it.
create or replace function viewpass.log_event(p_viewing uuid, p_actor text, p_type text, p_detail text)
returns void
language plpgsql volatile set search_path = ''
as $$
begin
  if (select count(*) from viewpass.viewing_events where viewing_id = p_viewing) < 80 then
    insert into viewpass.viewing_events (viewing_id, actor, type, detail)
    values (p_viewing, p_actor, p_type, left(coalesce(p_detail, ''), 500));
  end if;
end $$;

create or replace function viewpass.agent_json(a viewpass.agents) returns jsonb
language sql stable set search_path = ''
as $$
  select jsonb_build_object(
    'id', a.id,
    'full_name', a.full_name,
    'phone', a.phone,
    'brokerage', a.brokerage,
    'brn', a.brn,
    'email', a.email);
$$;

create or replace function viewpass.property_json(p viewpass.properties) returns jsonb
language sql stable set search_path = ''
as $$
  select jsonb_build_object(
    'id', p.id,
    'title', p.title,
    'area', p.area,
    'unit', p.unit,
    'details', p.details,
    'maps_url', p.maps_url,
    'lat', p.lat,
    'lng', p.lng,
    'listing_url', p.listing_url,
    'meeting_point', p.meeting_point,
    'parking', p.parking,
    'access_notes', p.access_notes,
    'bring_id', p.bring_id,
    'archived', p.archived,
    'updated_at', p.updated_at);
$$;

create or replace function viewpass.viewing_json(v viewpass.viewings, p viewpass.properties) returns jsonb
language sql stable set search_path = ''
as $$
  select jsonb_build_object(
    'id', v.id,
    'token', v.token,
    'property_id', v.property_id,
    'client_name', v.client_name,
    'client_phone', v.client_phone,
    'client_type', v.client_type,
    'lang', v.lang,
    'starts_at', v.starts_at,
    'duration_min', v.duration_min,
    'note', v.note,
    'status', v.status,
    'confirmed_at', v.confirmed_at,
    'reschedule_note', v.reschedule_note,
    'late_minutes', v.late_minutes,
    'arrived_at', v.arrived_at,
    'cancelled_by', v.cancelled_by,
    'cancel_reason', v.cancel_reason,
    'feedback_rating', v.feedback_rating,
    'feedback_comment', v.feedback_comment,
    'feedback_at', v.feedback_at,
    'first_opened_at', v.first_opened_at,
    'last_opened_at', v.last_opened_at,
    'open_count', v.open_count,
    'created_at', v.created_at,
    'property', viewpass.property_json(p));
$$;

-- One viewing with its activity log, for the agent who owns it.
create or replace function viewpass.viewing_detail(p_uid uuid, p_id uuid) returns jsonb
language sql stable set search_path = ''
as $$
  select viewpass.viewing_json(v, p) || jsonb_build_object(
           'events', coalesce((
             select jsonb_agg(jsonb_build_object(
                      'actor', e.actor, 'type', e.type, 'detail', e.detail, 'created_at', e.created_at)
                      order by e.id asc)
             from viewpass.viewing_events e
             where e.viewing_id = v.id), '[]'::jsonb))
  from viewpass.viewings v
  join viewpass.properties p on p.id = v.property_id
  where v.id = p_id and v.agent_id = p_uid;
$$;

-- Saves a property. With an "id" it updates that one. Without, it reuses the
-- agent's property of the same name and unit if there is one, so showing the
-- same home twice does not create a duplicate.
create or replace function viewpass.save_property(p_uid uuid, p jsonb) returns viewpass.properties
language plpgsql volatile set search_path = ''
as $$
declare
  v_id     uuid := nullif(p ->> 'id', '')::uuid;
  v_title  text := viewpass.clean(p ->> 'title', 120);
  v_unit   text := viewpass.clean(p ->> 'unit', 40);
  v_lat    double precision := nullif(p ->> 'lat', '')::double precision;
  v_lng    double precision := nullif(p ->> 'lng', '')::double precision;
  v_row    viewpass.properties%rowtype;
begin
  if v_title = '' then
    raise exception 'Add the building or project name' using errcode = 'P0001';
  end if;
  if v_lat is null or v_lng is null
     or v_lat < -90 or v_lat > 90 or v_lng < -180 or v_lng > 180 then
    v_lat := null;
    v_lng := null;
  end if;

  if v_id is null then
    select id into v_id
    from viewpass.properties
    where agent_id = p_uid and lower(title) = lower(v_title) and lower(unit) = lower(v_unit)
    order by updated_at desc
    limit 1;
  end if;

  if v_id is null then
    insert into viewpass.properties
      (agent_id, title, area, unit, details, maps_url, lat, lng, listing_url,
       meeting_point, parking, access_notes, bring_id)
    values
      (p_uid, v_title,
       viewpass.clean(p ->> 'area', 80),
       v_unit,
       viewpass.clean(p ->> 'details', 120),
       viewpass.clean_url(p ->> 'maps_url'),
       v_lat, v_lng,
       viewpass.clean_url(p ->> 'listing_url'),
       viewpass.clean(p ->> 'meeting_point', 300),
       viewpass.clean(p ->> 'parking', 300),
       viewpass.clean(p ->> 'access_notes', 500),
       coalesce((p ->> 'bring_id')::boolean, false))
    returning * into v_row;
  else
    -- Only the keys that were sent change; a missing key keeps what is saved.
    update viewpass.properties set
      title         = v_title,
      unit          = case when p ? 'unit' then v_unit else unit end,
      area          = case when p ? 'area' then viewpass.clean(p ->> 'area', 80) else area end,
      details       = case when p ? 'details' then viewpass.clean(p ->> 'details', 120) else details end,
      maps_url      = case when p ? 'maps_url' then viewpass.clean_url(p ->> 'maps_url') else maps_url end,
      lat           = case when p ? 'lat' or p ? 'lng' then v_lat else lat end,
      lng           = case when p ? 'lat' or p ? 'lng' then v_lng else lng end,
      listing_url   = case when p ? 'listing_url' then viewpass.clean_url(p ->> 'listing_url') else listing_url end,
      meeting_point = case when p ? 'meeting_point' then viewpass.clean(p ->> 'meeting_point', 300) else meeting_point end,
      parking       = case when p ? 'parking' then viewpass.clean(p ->> 'parking', 300) else parking end,
      access_notes  = case when p ? 'access_notes' then viewpass.clean(p ->> 'access_notes', 500) else access_notes end,
      bring_id      = case when p ? 'bring_id' then coalesce((p ->> 'bring_id')::boolean, false) else bring_id end,
      archived      = false,
      updated_at    = now()
    where id = v_id and agent_id = p_uid
    returning * into v_row;
    if not found then
      raise exception 'Property not found' using errcode = 'P0002';
    end if;
  end if;
  return v_row;
end $$;

create or replace function viewpass.parse_time(p_text text) returns timestamptz
language plpgsql stable set search_path = ''
as $$
declare
  v timestamptz;
begin
  begin
    v := nullif(btrim(coalesce(p_text, '')), '')::timestamptz;
  exception when others then
    v := null;
  end;
  if v is null then
    raise exception 'Pick a date and time' using errcode = 'P0001';
  end if;
  return v;
end $$;

-- ---------------------------------------------------------------------
-- API: accounts
-- ---------------------------------------------------------------------

-- Sign-up and sign-in answer {"error": "..."} instead of raising, so the
-- attempt counters they write are kept.
create or replace function public.vp_sign_up(p_key text, p jsonb, p_ip text default '') returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_name   text := viewpass.clean(p ->> 'full_name', 80);
  v_phone  text := viewpass.clean_phone(p ->> 'phone');
  v_pass   text := coalesce(p ->> 'password', '');
  v_bucket text := 'signup:' || coalesce(nullif(btrim(p_ip), ''), 'unknown');
  v_row    viewpass.agents%rowtype;
begin
  perform viewpass.require_server(p_key);
  if v_name = '' then
    return jsonb_build_object('error', 'Add your name');
  end if;
  if length(v_phone) < 8 then
    return jsonb_build_object('error', 'Add your WhatsApp number with country code');
  end if;
  if length(v_pass) < 8 or length(v_pass) > 200 then
    return jsonb_build_object('error', 'Use a password of at least 8 characters');
  end if;
  if viewpass.throttled(v_bucket, 10, 60) then
    return jsonb_build_object('error', 'Too many new accounts from this network. Try again in an hour.');
  end if;
  perform viewpass.note_attempt(v_bucket);

  if exists (select 1 from viewpass.agents where phone = v_phone) then
    return jsonb_build_object('error', 'That number already has an account. Sign in instead.');
  end if;

  insert into viewpass.agents (phone, password_hash, full_name, brokerage, brn, email)
  values (
    v_phone,
    extensions.crypt(v_pass, extensions.gen_salt('bf', 10)),
    v_name,
    viewpass.clean(p ->> 'brokerage', 80),
    viewpass.clean(p ->> 'brn', 20),
    lower(viewpass.clean(p ->> 'email', 160)))
  returning * into v_row;

  return jsonb_build_object(
    'session', viewpass.start_session(v_row.id),
    'agent', viewpass.agent_json(v_row));
end $$;

create or replace function public.vp_sign_in(p_key text, p_phone text, p_password text, p_ip text default '')
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_phone     text := viewpass.clean_phone(p_phone);
  v_pass      text := left(coalesce(p_password, ''), 200);
  v_by_phone  text := 'signin:' || viewpass.clean_phone(p_phone);
  v_by_ip     text := 'signin-ip:' || coalesce(nullif(btrim(p_ip), ''), 'unknown');
  v_row       viewpass.agents%rowtype;
  v_ok        boolean := false;
begin
  perform viewpass.require_server(p_key);
  if viewpass.throttled(v_by_phone, 8, 15) or viewpass.throttled(v_by_ip, 40, 15) then
    return jsonb_build_object('error', 'Too many tries. Wait 15 minutes, then try again.');
  end if;

  select * into v_row from viewpass.agents where phone = v_phone;
  if found then
    v_ok := v_row.password_hash = extensions.crypt(v_pass, v_row.password_hash);
  else
    -- Spend the same time as a real check, so the reply does not show
    -- which numbers have accounts.
    perform extensions.crypt(v_pass, extensions.gen_salt('bf', 10));
  end if;

  if not v_ok then
    perform viewpass.note_attempt(v_by_phone);
    perform viewpass.note_attempt(v_by_ip);
    return jsonb_build_object('error', 'Wrong number or password');
  end if;

  delete from viewpass.throttle where bucket = v_by_phone;
  return jsonb_build_object(
    'session', viewpass.start_session(v_row.id),
    'agent', viewpass.agent_json(v_row));
end $$;

create or replace function public.vp_sign_out(p_key text, p_session text) returns boolean
language plpgsql volatile security definer set search_path = ''
as $$
begin
  perform viewpass.require_server(p_key);
  delete from viewpass.sessions where token_hash = viewpass.sha(p_session);
  return found;
end $$;

create or replace function public.vp_me(p_key text, p_session text) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid uuid := viewpass.require_agent(p_key, p_session);
begin
  return (select viewpass.agent_json(a) from viewpass.agents a where a.id = v_uid);
end $$;

create or replace function public.vp_save_profile(p_key text, p_session text, p jsonb) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid   uuid := viewpass.require_agent(p_key, p_session);
  v_name  text := viewpass.clean(p ->> 'full_name', 80);
  v_phone text := viewpass.clean_phone(p ->> 'phone');
begin
  if v_name = '' then
    raise exception 'Add your name' using errcode = 'P0001';
  end if;
  if length(v_phone) < 8 then
    raise exception 'Add your WhatsApp number with country code' using errcode = 'P0001';
  end if;
  if exists (select 1 from viewpass.agents where phone = v_phone and id <> v_uid) then
    raise exception 'Another account already uses that number' using errcode = 'P0001';
  end if;
  update viewpass.agents set
    full_name  = v_name,
    phone      = v_phone,
    brokerage  = viewpass.clean(p ->> 'brokerage', 80),
    brn        = viewpass.clean(p ->> 'brn', 20),
    email      = lower(viewpass.clean(p ->> 'email', 160)),
    updated_at = now()
  where id = v_uid;
  return (select viewpass.agent_json(a) from viewpass.agents a where a.id = v_uid);
end $$;

-- Changing the password signs out every other device.
create or replace function public.vp_change_password(p_key text, p_session text, p_current text, p_new text)
returns boolean
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid  uuid := viewpass.require_agent(p_key, p_session);
  v_hash text;
begin
  select password_hash into v_hash from viewpass.agents where id = v_uid;
  if v_hash <> extensions.crypt(left(coalesce(p_current, ''), 200), v_hash) then
    raise exception 'Current password is not right' using errcode = 'P0001';
  end if;
  if length(coalesce(p_new, '')) < 8 or length(p_new) > 200 then
    raise exception 'Use a password of at least 8 characters' using errcode = 'P0001';
  end if;
  update viewpass.agents
  set password_hash = extensions.crypt(p_new, extensions.gen_salt('bf', 10)), updated_at = now()
  where id = v_uid;
  delete from viewpass.sessions
  where agent_id = v_uid and token_hash <> viewpass.sha(p_session);
  return true;
end $$;

-- ---------------------------------------------------------------------
-- API: properties and viewings, for signed-in agents
-- ---------------------------------------------------------------------

create or replace function public.vp_save_property(p_key text, p_session text, p jsonb) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid uuid := viewpass.require_agent(p_key, p_session);
begin
  return viewpass.property_json(viewpass.save_property(v_uid, p));
end $$;

create or replace function public.vp_archive_property(p_key text, p_session text, p_id uuid) returns boolean
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid uuid := viewpass.require_agent(p_key, p_session);
begin
  update viewpass.properties set archived = true, updated_at = now()
  where id = p_id and agent_id = v_uid;
  return found;
end $$;

-- Today and later in one list, earlier days in another. "Today" is the Dubai day.
create or replace function public.vp_dashboard(p_key text, p_session text) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid   uuid := viewpass.require_agent(p_key, p_session);
  v_today timestamptz := date_trunc('day', now() at time zone 'Asia/Dubai') at time zone 'Asia/Dubai';
begin
  return jsonb_build_object(
    'agent', (select viewpass.agent_json(a) from viewpass.agents a where a.id = v_uid),
    'upcoming', coalesce((
      select jsonb_agg(x.j order by x.starts_at asc)
      from (
        select viewpass.viewing_json(v, p) as j, v.starts_at
        from viewpass.viewings v
        join viewpass.properties p on p.id = v.property_id
        where v.agent_id = v_uid and v.starts_at >= v_today
        order by v.starts_at asc
        limit 200) x), '[]'::jsonb),
    'past', coalesce((
      select jsonb_agg(x.j order by x.starts_at desc)
      from (
        select viewpass.viewing_json(v, p) as j, v.starts_at
        from viewpass.viewings v
        join viewpass.properties p on p.id = v.property_id
        where v.agent_id = v_uid and v.starts_at < v_today
        order by v.starts_at desc
        limit 40) x), '[]'::jsonb));
end $$;

create or replace function public.vp_viewing(p_key text, p_session text, p_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid uuid := viewpass.require_agent(p_key, p_session);
  v_out jsonb := viewpass.viewing_detail(v_uid, p_id);
begin
  if v_out is null then
    return null;
  end if;
  return v_out || jsonb_build_object(
    'agent', (select viewpass.agent_json(a) from viewpass.agents a where a.id = v_uid));
end $$;

-- What the "new viewing" form needs: the agent, their recent properties, and
-- (when copying) the viewing to start from.
create or replace function public.vp_form_context(p_key text, p_session text, p_from uuid default null)
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid uuid := viewpass.require_agent(p_key, p_session);
begin
  return jsonb_build_object(
    'agent', (select viewpass.agent_json(a) from viewpass.agents a where a.id = v_uid),
    'properties', coalesce((
      select jsonb_agg(x.j)
      from (
        select viewpass.property_json(p) as j
        from viewpass.properties p
        where p.agent_id = v_uid and not p.archived
        order by p.updated_at desc
        limit 30) x), '[]'::jsonb),
    'from', case when p_from is null then null else viewpass.viewing_detail(v_uid, p_from) end);
end $$;

-- Creates a viewing and saves its property in the same step.
create or replace function public.vp_create_viewing(p_key text, p_session text, p jsonb) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid    uuid := viewpass.require_agent(p_key, p_session);
  v_name   text := viewpass.clean(p ->> 'client_name', 80);
  v_starts timestamptz;
  v_prop   viewpass.properties%rowtype;
  v_row    viewpass.viewings%rowtype;
begin
  if jsonb_typeof(p -> 'property') is distinct from 'object' then
    raise exception 'Add the building or project name' using errcode = 'P0001';
  end if;
  v_prop := viewpass.save_property(v_uid, p -> 'property');
  if v_name = '' then
    raise exception 'Add the client''s name' using errcode = 'P0001';
  end if;
  v_starts := viewpass.parse_time(p ->> 'starts_at');

  insert into viewpass.viewings
    (agent_id, property_id, client_name, client_phone, client_type, lang, starts_at, duration_min, note)
  values
    (v_uid, v_prop.id, v_name,
     viewpass.clean_phone(p ->> 'client_phone'),
     case when p ->> 'client_type' = 'tenant' then 'tenant' else 'buyer' end,
     case when p ->> 'lang' in ('ar', 'ru') then p ->> 'lang' else 'en' end,
     v_starts,
     least(greatest(coalesce(nullif(p ->> 'duration_min', '')::integer, 30), 5), 480),
     viewpass.clean(p ->> 'note', 500))
  returning * into v_row;

  perform viewpass.log_event(v_row.id, 'agent', 'created', '');
  return jsonb_build_object('id', v_row.id, 'token', v_row.token);
end $$;

-- Updates only the keys that are present. A "property" object updates the
-- viewing's property too. A new time puts the viewing back to "scheduled"
-- so the client confirms the new slot.
create or replace function public.vp_update_viewing(p_key text, p_session text, p_id uuid, p jsonb) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid     uuid := viewpass.require_agent(p_key, p_session);
  v         viewpass.viewings%rowtype;
  v_starts  timestamptz;
  v_changed boolean := false;
  v_name    text;
begin
  select * into v from viewpass.viewings where id = p_id and agent_id = v_uid for update;
  if not found then
    raise exception 'Viewing not found' using errcode = 'P0002';
  end if;

  if jsonb_typeof(p -> 'property') = 'object' then
    perform viewpass.save_property(v_uid, (p -> 'property') || jsonb_build_object('id', v.property_id));
  end if;

  v_starts := v.starts_at;
  if p ? 'starts_at' then
    v_starts  := viewpass.parse_time(p ->> 'starts_at');
    v_changed := v_starts <> v.starts_at;
  end if;

  v_name := v.client_name;
  if p ? 'client_name' then
    v_name := viewpass.clean(p ->> 'client_name', 80);
    if v_name = '' then
      raise exception 'Add the client''s name' using errcode = 'P0001';
    end if;
  end if;

  update viewpass.viewings set
    client_name     = v_name,
    client_phone    = case when p ? 'client_phone' then viewpass.clean_phone(p ->> 'client_phone') else client_phone end,
    client_type     = case when p ->> 'client_type' in ('buyer', 'tenant') then p ->> 'client_type' else client_type end,
    lang            = case when p ->> 'lang' in ('en', 'ar', 'ru') then p ->> 'lang' else lang end,
    duration_min    = case when p ? 'duration_min'
                           then least(greatest(coalesce(nullif(p ->> 'duration_min', '')::integer, duration_min), 5), 480)
                           else duration_min end,
    note            = case when p ? 'note' then viewpass.clean(p ->> 'note', 500) else note end,
    starts_at       = v_starts,
    status          = case when v_changed then 'scheduled' else status end,
    confirmed_at    = case when v_changed then null else confirmed_at end,
    late_minutes    = case when v_changed then null else late_minutes end,
    arrived_at      = case when v_changed then null else arrived_at end,
    reschedule_note = case when v_changed then '' else reschedule_note end,
    cancelled_by    = case when v_changed then null else cancelled_by end,
    cancel_reason   = case when v_changed then '' else cancel_reason end,
    updated_at      = now()
  where id = v.id;

  if v_changed then
    perform viewpass.log_event(v.id, 'agent', 'time_changed',
      to_char(v_starts at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'));
  end if;
  return viewpass.viewing_detail(v_uid, p_id);
end $$;

create or replace function public.vp_set_status(p_key text, p_session text, p_id uuid, p_status text) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid uuid := viewpass.require_agent(p_key, p_session);
begin
  if p_status is null or p_status not in ('scheduled', 'confirmed', 'completed', 'no_show', 'cancelled') then
    raise exception 'Unknown status' using errcode = 'P0001';
  end if;

  update viewpass.viewings set
    status          = p_status,
    confirmed_at    = case when p_status = 'confirmed' then coalesce(confirmed_at, now())
                           when p_status = 'scheduled' then null
                           else confirmed_at end,
    cancelled_by    = case when p_status = 'cancelled' then 'agent' else null end,
    cancel_reason   = '',
    reschedule_note = case when p_status in ('scheduled', 'confirmed') then '' else reschedule_note end,
    updated_at      = now()
  where id = p_id and agent_id = v_uid;
  if not found then
    raise exception 'Viewing not found' using errcode = 'P0002';
  end if;

  perform viewpass.log_event(p_id, 'agent',
    case p_status when 'confirmed' then 'marked_confirmed'
                  when 'scheduled' then 'reopened'
                  else p_status end, '');
  return viewpass.viewing_detail(v_uid, p_id);
end $$;

create or replace function public.vp_delete_viewing(p_key text, p_session text, p_id uuid) returns boolean
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid uuid := viewpass.require_agent(p_key, p_session);
begin
  delete from viewpass.viewings where id = p_id and agent_id = v_uid;
  return found;
end $$;

-- ---------------------------------------------------------------------
-- API: the client link (no sign-in; the token is the key)
-- ---------------------------------------------------------------------

-- Only what the client needs to see. No ids, no client phone, first name only.
-- "siblings" are the client's other viewings with the same agent on the same
-- Dubai day, so a tour of several homes reads as one schedule.
create or replace function viewpass.public_viewing(p_token text) returns jsonb
language sql stable set search_path = ''
as $$
  select jsonb_build_object(
    'token', v.token,
    'status', v.status,
    'starts_at', v.starts_at,
    'duration_min', v.duration_min,
    'client_first_name', split_part(btrim(v.client_name), ' ', 1),
    'client_type', v.client_type,
    'lang', v.lang,
    'note', v.note,
    'late_minutes', v.late_minutes,
    'arrived_at', v.arrived_at,
    'cancelled_by', v.cancelled_by,
    'reschedule_note', v.reschedule_note,
    'feedback_rating', v.feedback_rating,
    'property', jsonb_build_object(
      'title', p.title,
      'area', p.area,
      'unit', p.unit,
      'details', p.details,
      'maps_url', p.maps_url,
      'lat', p.lat,
      'lng', p.lng,
      'listing_url', p.listing_url,
      'meeting_point', p.meeting_point,
      'parking', p.parking,
      'access_notes', p.access_notes,
      'bring_id', p.bring_id),
    'agent', jsonb_build_object(
      'name', a.full_name,
      'phone', a.phone,
      'brokerage', a.brokerage,
      'brn', a.brn),
    'siblings', coalesce((
      select jsonb_agg(jsonb_build_object(
               'token', s.token,
               'title', sp.title,
               'unit', sp.unit,
               'starts_at', s.starts_at,
               'status', s.status)
               order by s.starts_at asc)
      from viewpass.viewings s
      join viewpass.properties sp on sp.id = s.property_id
      where v.client_phone <> ''
        and s.agent_id = v.agent_id
        and s.client_phone = v.client_phone
        and s.id <> v.id
        and s.status <> 'cancelled'
        and (s.starts_at at time zone 'Asia/Dubai')::date = (v.starts_at at time zone 'Asia/Dubai')::date
    ), '[]'::jsonb))
  from viewpass.viewings v
  join viewpass.properties p on p.id = v.property_id
  join viewpass.agents a on a.id = v.agent_id
  where v.token = p_token
    and length(p_token) between 8 and 40;
$$;

create or replace function public.vp_get_viewing(p_key text, p_token text) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform viewpass.require_server(p_key);
  return viewpass.public_viewing(p_token);
end $$;

-- Everything the client can do from the link. An action that does not fit
-- the current state is ignored and the current state is returned.
create or replace function public.vp_viewing_action(
  p_key     text,
  p_token   text,
  p_action  text,
  p_detail  text default '',
  p_minutes integer default null,
  p_rating  text default null)
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v        viewpass.viewings%rowtype;
  v_detail text := left(btrim(coalesce(p_detail, '')), 500);
  v_active boolean;
begin
  perform viewpass.require_server(p_key);
  select * into v from viewpass.viewings where token = p_token for update;
  if not found then
    return null;
  end if;
  v_active := v.status in ('scheduled', 'confirmed', 'reschedule_requested');

  if p_action = 'open' then
    update viewpass.viewings set
      open_count      = open_count + 1,
      last_opened_at  = now(),
      first_opened_at = coalesce(first_opened_at, now())
    where id = v.id;
    if v.first_opened_at is null then
      perform viewpass.log_event(v.id, 'client', 'opened', '');
    end if;

  elsif p_action = 'confirm' and v.status in ('scheduled', 'reschedule_requested') then
    update viewpass.viewings set
      status = 'confirmed', confirmed_at = now(), reschedule_note = '', updated_at = now()
    where id = v.id;
    perform viewpass.log_event(v.id, 'client', 'confirmed', '');

  elsif p_action = 'reschedule' and v_active then
    update viewpass.viewings set
      status = 'reschedule_requested', reschedule_note = v_detail, confirmed_at = null, updated_at = now()
    where id = v.id;
    perform viewpass.log_event(v.id, 'client', 'reschedule_requested', v_detail);

  elsif p_action = 'late' and v.status in ('scheduled', 'confirmed')
        and p_minutes between 1 and 180 then
    update viewpass.viewings set
      late_minutes = p_minutes,
      status = 'confirmed', confirmed_at = coalesce(confirmed_at, now()),
      updated_at = now()
    where id = v.id;
    perform viewpass.log_event(v.id, 'client', 'late', p_minutes::text);

  elsif p_action = 'arrived' and v.status in ('scheduled', 'confirmed') and v.arrived_at is null then
    update viewpass.viewings set
      arrived_at = now(), status = 'confirmed', confirmed_at = coalesce(confirmed_at, now()), updated_at = now()
    where id = v.id;
    perform viewpass.log_event(v.id, 'client', 'arrived', '');

  elsif p_action = 'cancel' and v_active then
    update viewpass.viewings set
      status = 'cancelled', cancelled_by = 'client', cancel_reason = v_detail, updated_at = now()
    where id = v.id;
    perform viewpass.log_event(v.id, 'client', 'cancelled', v_detail);

  elsif p_action = 'feedback' and v.status <> 'cancelled'
        and p_rating in ('interested', 'maybe', 'not_interested')
        and (v.arrived_at is not null or now() >= v.starts_at) then
    update viewpass.viewings set
      feedback_rating  = p_rating,
      feedback_comment = v_detail,
      feedback_at      = now(),
      status           = case when status in ('scheduled', 'confirmed') then 'completed' else status end,
      updated_at       = now()
    where id = v.id;
    perform viewpass.log_event(v.id, 'client', 'feedback',
      p_rating || case when v_detail <> '' then ': ' || v_detail else '' end);
  end if;

  return viewpass.public_viewing(p_token);
end $$;

-- ---------------------------------------------------------------------
-- Who may call what
-- ---------------------------------------------------------------------

-- Internal helpers: nobody but the owner.
revoke all on all functions in schema viewpass from public, anon, authenticated;

-- The API: callable with the project's publishable key (role "anon"). The
-- server key inside each function is what actually lets a call through.
do $$
declare
  r record;
begin
  for r in
    select p.oid::regprocedure as sig
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname like 'vp\_%'
  loop
    execute format('revoke all on function %s from public, anon, authenticated', r.sig);
    execute format('grant execute on function %s to anon, service_role', r.sig);
  end loop;
end $$;

notify pgrst, 'reload schema';
