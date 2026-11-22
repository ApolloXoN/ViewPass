-- =====================================================================
-- ViewPass v0.2: fixes from the first full review
--
-- 1. Editing a viewing's building or unit no longer renames the saved
--    property behind it. Before, changing "Apt 2304" to "Apt 1805" on one
--    viewing renamed the shared property, so every other viewing of
--    Apt 2304 (other clients, past viewings) showed Apt 1805 too. Now a
--    different building or unit points the viewing at the agent's saved
--    property of that name, or a new one. Picking a saved property and
--    then changing its unit behaves the same way.
-- 2. WhatsApp numbers must carry a country code. A number that still starts
--    with 0 cannot be opened by WhatsApp, so the client's WhatsApp button
--    (or the agent's) would silently fail.
-- 3. An index for the viewing -> property link.
--
-- Safe to run more than once. Changes nothing outside viewpass.* and
-- public.vp_*.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Properties: never rename a saved home by accident
-- ---------------------------------------------------------------------

-- Saves a property and returns it.
--   * With an "id" that names the same home (same building and unit, any
--     letter case), that property is updated.
--   * With an "id" whose building or unit has changed, the saved property is
--     left alone: the agent's property of the new name and unit is reused,
--     or a new one is made.
--   * Without an "id", the agent's property of the same name and unit is
--     reused, so showing the same home twice does not create a duplicate.
-- Only the keys that were sent change; a missing key keeps what is saved.
create or replace function viewpass.save_property(p_uid uuid, p jsonb) returns viewpass.properties
language plpgsql volatile set search_path = ''
as $$
declare
  v_id     uuid := nullif(p ->> 'id', '')::uuid;
  v_title  text := viewpass.clean(p ->> 'title', 120);
  v_unit   text := viewpass.clean(p ->> 'unit', 40);
  v_lat    double precision := nullif(p ->> 'lat', '')::double precision;
  v_lng    double precision := nullif(p ->> 'lng', '')::double precision;
  v_old    viewpass.properties%rowtype;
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

  if v_id is not null then
    select * into v_old from viewpass.properties where id = v_id and agent_id = p_uid;
    if not found then
      raise exception 'Property not found' using errcode = 'P0002';
    end if;
    if not (p ? 'unit') then
      v_unit := v_old.unit;
    end if;
    if lower(v_old.title) <> lower(v_title) or lower(v_old.unit) <> lower(v_unit) then
      -- A different home. Leave the saved one as it is.
      v_id := null;
    end if;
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
    update viewpass.properties set
      title         = v_title,
      unit          = v_unit,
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
  end if;
  return v_row;
end $$;

-- ---------------------------------------------------------------------
-- 2. WhatsApp numbers need a country code
-- ---------------------------------------------------------------------

-- The client's number as digits, or '' when none was given. Refuses numbers
-- WhatsApp cannot open: too short, or still starting with 0 (no country code).
create or replace function viewpass.client_phone(p_text text) returns text
language plpgsql immutable set search_path = ''
as $$
declare
  v text := viewpass.clean_phone(p_text);
begin
  if v <> '' and (length(v) < 8 or v like '0%') then
    raise exception 'Add the client''s WhatsApp number with the country code, like +44 7700 900123'
      using errcode = 'P0001';
  end if;
  return v;
end $$;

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
  if length(v_phone) < 8 or v_phone like '0%' then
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
  if length(v_phone) < 8 or v_phone like '0%' then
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
     viewpass.client_phone(p ->> 'client_phone'),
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
-- viewing's property, or moves the viewing to another property when the
-- building or unit changed. A new time puts the viewing back to "scheduled"
-- so the client confirms the new slot.
create or replace function public.vp_update_viewing(p_key text, p_session text, p_id uuid, p jsonb) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid      uuid := viewpass.require_agent(p_key, p_session);
  v          viewpass.viewings%rowtype;
  v_prop     viewpass.properties%rowtype;
  v_property uuid;
  v_starts   timestamptz;
  v_changed  boolean := false;
  v_name     text;
begin
  select * into v from viewpass.viewings where id = p_id and agent_id = v_uid for update;
  if not found then
    raise exception 'Viewing not found' using errcode = 'P0002';
  end if;

  v_property := v.property_id;
  if jsonb_typeof(p -> 'property') = 'object' then
    v_prop := viewpass.save_property(v_uid, (p -> 'property') || jsonb_build_object('id', v.property_id));
    v_property := v_prop.id;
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
    property_id     = v_property,
    client_name     = v_name,
    client_phone    = case when p ? 'client_phone' then viewpass.client_phone(p ->> 'client_phone') else client_phone end,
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

-- ---------------------------------------------------------------------
-- 3. Index
-- ---------------------------------------------------------------------

create index if not exists viewings_property_idx on viewpass.viewings (property_id);

-- ---------------------------------------------------------------------
-- Who may call what (same rules as the first migration)
-- ---------------------------------------------------------------------

revoke all on all functions in schema viewpass from public, anon, authenticated;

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
