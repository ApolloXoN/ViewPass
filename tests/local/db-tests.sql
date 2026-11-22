-- Database tests: who can do what, accounts, and the client-link state machine.
-- Run with: tests/local/db.sh reset && tests/local/db.sh test
\set ON_ERROR_STOP on
\pset format unaligned
\pset tuples_only on

create schema if not exists test;
grant usage on schema test to public;

create or replace function test.ok(p_cond boolean, p_msg text) returns text
language plpgsql as $$
begin
  if p_cond is not true then
    raise exception 'FAILED: %', p_msg;
  end if;
  return 'ok   ' || p_msg;
end $$;

-- Runs p_sql as the current role and expects it to fail with a message matching p_like.
create or replace function test.throws(p_sql text, p_like text, p_msg text) returns text
language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when others then
    if sqlerrm ilike p_like then
      return 'ok   ' || p_msg;
    end if;
    raise exception 'FAILED: % (wrong error: %)', p_msg, sqlerrm;
  end;
  raise exception 'FAILED: % (no error raised)', p_msg;
end $$;
grant execute on all functions in schema test to public;

\set key 'local-test-server-key-0123456789abcdef'
\set badkey 'not-the-right-key-0123456789abcdefghij'

-- The API is called the way the app calls it: as "anon", with the server key.
set role anon;

-- ------------------------------------------------------------ before setup
select test.throws(format($$select public.vp_get_viewing(%L, 'abcdefghijkl')$$, :'key'),
  '%not set up%', 'nothing works until the server key is registered');

reset role;
insert into viewpass.settings (key, value)
values ('server_key_sha256', encode(sha256(convert_to(:'key', 'utf8')), 'hex'));
set role anon;

-- ------------------------------------------------------------ the gate
select test.throws(format($$select public.vp_get_viewing(%L, 'abcdefghijkl')$$, :'badkey'),
  '%Server key rejected%', 'a wrong server key is rejected');
select test.throws($$select public.vp_get_viewing('', 'abcdefghijkl')$$,
  '%Server key rejected%', 'an empty server key is rejected');
select test.throws(format($$select public.vp_dashboard(%L, 'x')$$, :'key'),
  '%Sign in%', 'agent functions need a session');
select test.throws(format($$select public.vp_dashboard(%L, %L)$$, :'key', repeat('a', 64)),
  '%Sign in%', 'a made-up session is rejected');
select test.throws('select * from viewpass.viewings', '%permission denied%', 'the API role cannot read tables');
select test.throws('select * from viewpass.agents', '%permission denied%', 'the API role cannot read accounts');
select test.throws('select viewpass.gen_token()', '%permission denied%', 'the API role cannot call internal functions');
select test.throws(format($$select viewpass.require_server(%L)$$, :'key'), '%permission denied%', 'internal checks are not callable');
select test.ok(public.vp_get_viewing(:'key', 'nope-nope-nope') is null, 'unknown token returns nothing');
select test.ok(public.vp_viewing_action(:'key', 'nope-nope-nope', 'confirm') is null, 'action on unknown token returns nothing');

reset role;
set role authenticated;
select test.throws(format($$select public.vp_get_viewing(%L, 'abcdefghijkl')$$, :'key'),
  '%permission denied%', 'signed-in users of another app in the project cannot call the API');
reset role;
set role anon;

-- ------------------------------------------------------------ accounts
select test.ok(public.vp_sign_up(:'key', '{"full_name":"","phone":"971501112222","password":"password1"}') ->> 'error' ilike '%name%', 'sign-up needs a name');
select test.ok(public.vp_sign_up(:'key', '{"full_name":"Amira","phone":"123","password":"password1"}') ->> 'error' ilike '%WhatsApp%', 'sign-up needs a real number');
select test.ok(public.vp_sign_up(:'key', '{"full_name":"Amira","phone":"07700900123","password":"password1"}') ->> 'error' ilike '%country code%', 'sign-up needs the country code (WhatsApp cannot open 0...)');
select test.ok(public.vp_sign_up(:'key', '{"full_name":"Amira","phone":"971501112222","password":"short"}') ->> 'error' ilike '%8 characters%', 'sign-up needs a real password');

select public.vp_sign_up(:'key',
  '{"full_name":"  Amira Haddad ","phone":"+971 50 111 2222","password":"correct horse","brokerage":"Test Realty","brn":"12345","email":"Amira@Test.Local"}',
  '203.0.113.7') as su_a \gset
select :'su_a'::jsonb ->> 'session' as sa \gset
select test.ok(length(:'sa') = 64, 'sign-up returns a session');
select test.ok(:'su_a'::jsonb #>> '{agent,full_name}' = 'Amira Haddad', 'name is trimmed');
select test.ok(:'su_a'::jsonb #>> '{agent,phone}' = '971501112222', 'phone is stored as digits');
select test.ok(:'su_a'::jsonb #>> '{agent,email}' = 'amira@test.local', 'email is lowercased');
select test.ok(not (:'su_a'::jsonb -> 'agent' ? 'password_hash'), 'the password hash never leaves the database');

select test.ok(public.vp_sign_up(:'key', '{"full_name":"Imposter","phone":"971501112222","password":"password1"}') ->> 'error' ilike '%already has an account%', 'one account per number');

select public.vp_sign_up(:'key', '{"full_name":"Boris Petrov","phone":"971502223333","password":"another pass"}', '203.0.113.8') ->> 'session' as sb \gset

select test.ok(public.vp_sign_in(:'key', '971501112222', 'wrong password', '203.0.113.7') ->> 'error' = 'Wrong number or password', 'wrong password is refused');
select test.ok(public.vp_sign_in(:'key', '971509999999', 'whatever123', '203.0.113.7') ->> 'error' = 'Wrong number or password', 'unknown number gets the same answer');
select public.vp_sign_in(:'key', '+971 50 111 2222', 'correct horse', '203.0.113.7') ->> 'session' as sa2 \gset
select test.ok(length(:'sa2') = 64 and :'sa2' <> :'sa', 'sign-in returns a new session');
select test.ok(public.vp_me(:'key', :'sa2') ->> 'full_name' = 'Amira Haddad', 'the session identifies the agent');

reset role;
select test.ok((select count(*) from viewpass.sessions where token_hash = :'sa') = 0, 'session tokens are stored hashed, not in the clear');
select test.ok((select password_hash from viewpass.agents where phone = '971501112222') like '$2a$10$%', 'passwords are stored as bcrypt');
set role anon;

-- lock-out after repeated failures
select public.vp_sign_in(:'key', '971502223333', 'bad guess ' || g, '198.51.100.1') from generate_series(1, 8) g \g /dev/null
select test.ok(public.vp_sign_in(:'key', '971502223333', 'another pass', '198.51.100.1') ->> 'error' ilike '%Too many tries%', 'eight wrong passwords lock sign-in for that number');
select test.ok(public.vp_me(:'key', :'sb') ->> 'full_name' = 'Boris Petrov', 'existing sessions keep working during a lock-out');
reset role;
delete from viewpass.throttle;
set role anon;

-- sign-up flood
select public.vp_sign_up(:'key', jsonb_build_object('full_name', 'Bot ' || g, 'phone', '9715055500' || lpad(g::text, 2, '0'), 'password', 'password1'), '192.0.2.50') from generate_series(1, 10) g \g /dev/null
select test.ok(public.vp_sign_up(:'key', '{"full_name":"Bot 11","phone":"971505550099","password":"password1"}', '192.0.2.50') ->> 'error' ilike '%Too many new accounts%', 'sign-ups are limited per network');
reset role;
delete from viewpass.agents where full_name like 'Bot %';
delete from viewpass.throttle;
set role anon;

-- profile and password
select test.throws(format($$select public.vp_save_profile(%L, %L, '{"full_name":"","phone":"971501112222"}')$$, :'key', :'sa'), '%Add your name%', 'profile needs a name');
select test.throws(format($$select public.vp_save_profile(%L, %L, '{"full_name":"Amira","phone":"971502223333"}')$$, :'key', :'sa'), '%Another account%', 'cannot take another agent''s number');
select test.throws(
  format($$select public.vp_save_profile(%L, %L, '{"full_name":"Amira Haddad","phone":"0501112222"}')$$, :'key', :'sa'),
  '%country code%', 'the profile number needs the country code');
select test.ok(public.vp_save_profile(:'key', :'sa', '{"full_name":"Amira Haddad","phone":"971501112222","brokerage":"Haddad Homes","brn":"54321"}') ->> 'brokerage' = 'Haddad Homes', 'profile saves');
select test.throws(format($$select public.vp_change_password(%L, %L, 'nope nope', 'brand new pass')$$, :'key', :'sa'), '%Current password%', 'password change needs the current password');
select test.ok(public.vp_change_password(:'key', :'sa', 'correct horse', 'brand new pass'), 'password changes');
select test.throws(format($$select public.vp_me(%L, %L)$$, :'key', :'sa2'), '%Sign in%', 'changing the password signs out other devices');
select test.ok(public.vp_me(:'key', :'sa') ->> 'brn' = '54321', 'the device that changed it stays signed in');
select test.ok(public.vp_sign_in(:'key', '971501112222', 'brand new pass') ->> 'session' is not null, 'the new password works');

-- ------------------------------------------------------------ agent A creates viewings
select test.throws(
  format($$select public.vp_create_viewing(%L, %L, '{"client_name":"Sara Khan","starts_at":"2030-01-05T16:00:00+04:00","property":{"title":"Burj Vista","listing_url":"javascript:alert(1)"}}')$$, :'key', :'sa'),
  '%Links must start%', 'unsafe links are rejected');
select test.throws(
  format($$select public.vp_create_viewing(%L, %L, '{"client_name":"Sara Khan","starts_at":"not a date","property":{"title":"Burj Vista"}}')$$, :'key', :'sa'),
  '%Pick a date%', 'bad dates are rejected');
select test.throws(
  format($$select public.vp_create_viewing(%L, %L, '{"client_name":" ","starts_at":"2030-01-05T16:00:00+04:00","property":{"title":"Burj Vista"}}')$$, :'key', :'sa'),
  '%client%', 'client name is required');
select test.throws(
  format($$select public.vp_create_viewing(%L, %L, '{"client_name":"Sara","starts_at":"2030-01-05T16:00:00+04:00","property":{"title":" "}}')$$, :'key', :'sa'),
  '%building%', 'property name is required');

select public.vp_create_viewing(:'key', :'sa', '{
  "client_name": "Sara Khan", "client_phone": "+44 7700 900123", "client_type": "tenant", "lang": "ar",
  "starts_at": "2030-01-05T16:00:00+04:00", "duration_min": 45, "note": "See you there",
  "property": {"title": "Burj Vista Tower 1", "area": "Downtown Dubai", "unit": "2304", "details": "2 bed, Burj view",
               "maps_url": "https://maps.app.goo.gl/abc", "lat": 25.1936, "lng": 55.2713,
               "meeting_point": "Tower 1 lobby", "parking": "Visitor parking P1", "bring_id": true}
}') as created \gset
select :'created'::jsonb ->> 'id' as vid, :'created'::jsonb ->> 'token' as tok \gset
select test.ok(length(:'tok') = 12 and :'tok' ~ '^[A-Za-z0-9]+$', 'token is 12 url-safe characters');

select public.vp_dashboard(:'key', :'sa') as dash \gset
select test.ok(jsonb_array_length(:'dash'::jsonb -> 'upcoming') = 1, 'dashboard lists the new viewing');
select test.ok(:'dash'::jsonb #>> '{upcoming,0,property,title}' = 'Burj Vista Tower 1', 'dashboard row carries the property');
select test.ok(:'dash'::jsonb #>> '{agent,full_name}' = 'Amira Haddad', 'dashboard carries the agent');
select public.vp_form_context(:'key', :'sa') as ctx \gset
select test.ok(jsonb_array_length(:'ctx'::jsonb -> 'properties') = 1, 'the property was saved for reuse');
select (:'ctx'::jsonb #>> '{properties,0,id}') as pid \gset

-- same building and unit again, later the same day, same client: reuses the property and forms a tour
select public.vp_create_viewing(:'key', :'sa', '{
  "client_name": "Sara Khan", "client_phone": "447700900123",
  "starts_at": "2030-01-05T17:30:00+04:00",
  "property": {"title": "burj vista tower 1", "unit": "2304", "area": "Downtown Dubai", "meeting_point": "Tower 1 lobby, by the concierge"}
}') ->> 'id' as vid2 \gset
select public.vp_form_context(:'key', :'sa', :'vid2'::uuid) as ctx2 \gset
select test.ok(jsonb_array_length(:'ctx2'::jsonb -> 'properties') = 1, 'same name and unit does not create a duplicate property');
select test.ok(:'ctx2'::jsonb #>> '{properties,0,meeting_point}' = 'Tower 1 lobby, by the concierge', 'the saved property takes the newer details');
select test.ok(:'ctx2'::jsonb #>> '{from,client_name}' = 'Sara Khan', 'a viewing can be loaded to copy from');
select test.ok(jsonb_array_length(public.vp_dashboard(:'key', :'sa') -> 'upcoming') = 2, 'second viewing is listed');

-- a different home, a different client
select public.vp_create_viewing(:'key', :'sa', '{
  "client_name": "Omar", "starts_at": "2030-01-06T10:00:00+04:00",
  "property": {"title": "Act One Act Two", "area": "Downtown Dubai"}
}') ->> 'id' as vid3 \gset

-- ------------------------------------------------------------ agent B cannot touch A's data
select test.ok(public.vp_viewing(:'key', :'sb', :'vid'::uuid) is null, 'another agent cannot read the viewing');
select test.ok(jsonb_array_length(public.vp_dashboard(:'key', :'sb') -> 'upcoming') = 0, 'another agent sees an empty dashboard');
select test.ok(jsonb_array_length(public.vp_form_context(:'key', :'sb') -> 'properties') = 0, 'another agent sees no properties');
select test.ok(public.vp_form_context(:'key', :'sb', :'vid'::uuid) -> 'from' = 'null'::jsonb, 'another agent cannot copy the viewing');
select test.throws(format($$select public.vp_update_viewing(%L, %L, %L, '{"note":"x"}')$$, :'key', :'sb', :'vid'), '%not found%', 'another agent cannot edit the viewing');
select test.throws(format($$select public.vp_set_status(%L, %L, %L, 'cancelled')$$, :'key', :'sb', :'vid'), '%not found%', 'another agent cannot cancel the viewing');
select test.ok(public.vp_delete_viewing(:'key', :'sb', :'vid'::uuid) = false, 'another agent cannot delete the viewing');
select test.ok(public.vp_archive_property(:'key', :'sb', :'pid'::uuid) = false, 'another agent cannot archive the property');
select test.throws(
  format($$select public.vp_save_property(%L, %L, '{"id":"%s","title":"Hijack"}')$$, :'key', :'sb', :'pid'),
  '%not found%', 'another agent cannot overwrite the property');

-- ------------------------------------------------------------ the client link
select public.vp_get_viewing(:'key', :'tok') as pub \gset
select test.ok(:'pub'::jsonb ->> 'client_first_name' = 'Sara', 'link shows the first name only');
select test.ok(not (:'pub'::jsonb ? 'client_phone') and not (:'pub'::jsonb ? 'id'), 'link exposes no phone or internal id');
select test.ok(:'pub'::jsonb #>> '{agent,name}' = 'Amira Haddad', 'link shows the agent');
select test.ok(:'pub'::jsonb #>> '{agent,brokerage}' = 'Haddad Homes', 'link shows the brokerage');
select test.ok(:'pub'::jsonb #>> '{property,parking}' = 'Visitor parking P1', 'link shows parking');
select test.ok(:'pub'::jsonb ->> 'lang' = 'ar' and :'pub'::jsonb ->> 'client_type' = 'tenant', 'language and client type are kept');
select test.ok(jsonb_array_length(:'pub'::jsonb -> 'siblings') = 1, 'the client''s other viewing that day is listed as a tour');
select test.ok(:'pub'::jsonb #>> '{siblings,0,title}' = 'burj vista tower 1', 'the tour stop carries its property name (latest spelling wins)');
select test.ok(not (:'pub'::jsonb #> '{siblings,0}' ? 'id'), 'tour stops expose no internal ids');

select test.ok(public.vp_viewing_action(:'key', :'tok', 'feedback', 'nice', null, 'interested') ->> 'feedback_rating' is null, 'no feedback before the viewing');
select test.ok(public.vp_viewing_action(:'key', :'tok', 'open') ->> 'status' = 'scheduled', 'opening does not change the status');
select public.vp_viewing_action(:'key', :'tok', 'open') \g /dev/null
select test.ok(public.vp_viewing_action(:'key', :'tok', 'confirm') ->> 'status' = 'confirmed', 'client confirms');
select test.ok(public.vp_viewing_action(:'key', :'tok', 'late', '', 999) ->> 'late_minutes' is null, 'absurd delays are ignored');
select test.ok(public.vp_viewing_action(:'key', :'tok', 'late', '', 15) ->> 'late_minutes' = '15', 'client reports running late');
select test.ok(public.vp_viewing_action(:'key', :'tok', 'explode') ->> 'status' = 'confirmed', 'unknown actions are ignored');
select test.ok(public.vp_viewing_action(:'key', :'tok', 'reschedule', 'Tomorrow after 5') ->> 'status' = 'reschedule_requested', 'client asks for another time');
select test.ok(public.vp_viewing_action(:'key', :'tok', 'late', '', 10) ->> 'late_minutes' = '15', 'no late updates while a new time is pending');
select test.throws(format($$select public.vp_viewing_action(%L, %L, 'confirm')$$, :'badkey', :'tok'), '%Server key rejected%', 'client actions need the server key too');

-- ------------------------------------------------------------ agent A reacts
select public.vp_viewing(:'key', :'sa', :'vid'::uuid) as full \gset
select test.ok(:'full'::jsonb ->> 'reschedule_note' = 'Tomorrow after 5', 'agent sees the request');
select test.ok(:'full'::jsonb ->> 'open_count' = '2', 'opens are counted');
select test.ok((select count(*) from jsonb_array_elements(:'full'::jsonb -> 'events') e where e ->> 'type' = 'opened') = 1, 'first open is logged once');
select test.ok(:'full'::jsonb #>> '{agent,phone}' = '971501112222', 'the viewing carries the agent for sharing');

select public.vp_update_viewing(:'key', :'sa', :'vid'::uuid, '{"starts_at":"2030-01-06T18:30:00+04:00"}') as moved \gset
select test.ok(:'moved'::jsonb ->> 'status' = 'scheduled', 'a new time needs a fresh confirmation');
select test.ok(:'moved'::jsonb ->> 'late_minutes' is null and :'moved'::jsonb ->> 'reschedule_note' = '', 'old replies are cleared');
select test.ok((:'moved'::jsonb ->> 'starts_at')::timestamptz = '2030-01-06T14:30:00Z'::timestamptz, 'the new time is stored');
select test.ok(:'moved'::jsonb ->> 'client_name' = 'Sara Khan', 'other fields are untouched');
select test.ok(jsonb_array_length(public.vp_get_viewing(:'key', :'tok') -> 'siblings') = 0, 'a viewing moved to another day leaves the tour');
select test.ok(public.vp_update_viewing(:'key', :'sa', :'vid'::uuid, '{"note":"Updated note"}') ->> 'status' = 'scheduled', 'editing a note keeps the status');
select test.ok(public.vp_update_viewing(:'key', :'sa', :'vid'::uuid, '{"property":{"title":"Burj Vista Tower 1","unit":"2304","parking":"Valet at the drop-off"}}') #>> '{property,parking}' = 'Valet at the drop-off', 'editing a viewing can update its property');
select test.ok(public.vp_get_viewing(:'key', :'tok') #>> '{property,parking}' = 'Valet at the drop-off', 'the client link shows the corrected details');

-- Changing the unit on one viewing must not rename the home behind the others.
select test.ok(public.vp_update_viewing(:'key', :'sa', :'vid2'::uuid,
  '{"property":{"title":"Burj Vista Tower 1","unit":"1805","area":"Downtown Dubai","parking":"Visitor parking P2"}}') #>> '{property,unit}' = '1805',
  'a viewing can move to another unit');
select test.ok(public.vp_viewing(:'key', :'sa', :'vid'::uuid) #>> '{property,unit}' = '2304', 'the other viewing of the old unit keeps its unit');
select test.ok(public.vp_get_viewing(:'key', :'tok') #>> '{property,parking}' = 'Valet at the drop-off', 'and keeps its own details');
select test.ok(public.vp_viewing(:'key', :'sa', :'vid2'::uuid) #>> '{property,parking}' = 'Visitor parking P2', 'the moved viewing has the new unit''s details');
select test.ok(jsonb_array_length(public.vp_form_context(:'key', :'sa') -> 'properties') = 3, 'the new unit is saved as its own property');
-- Moving back to the old unit reuses the saved property instead of making another.
select test.ok((public.vp_update_viewing(:'key', :'sa', :'vid2'::uuid,
  '{"property":{"title":"BURJ VISTA TOWER 1","unit":"2304"}}') #>> '{property,id}') = :'pid', 'moving back reuses the saved property');
select test.ok(jsonb_array_length(public.vp_form_context(:'key', :'sa') -> 'properties') = 3, 'no duplicate property');
-- Picking a saved property and then changing its unit, on a new viewing.
select test.ok((public.vp_create_viewing(:'key', :'sa', format('{
  "client_name": "Lina", "starts_at": "2030-01-07T11:00:00+04:00",
  "property": {"id": "%s", "title": "Burj Vista Tower 1", "unit": "4401"}}', :'pid')::jsonb) ->> 'id') is not null,
  'a new viewing can start from a saved property with another unit');
select test.ok(public.vp_viewing(:'key', :'sa', :'vid'::uuid) #>> '{property,unit}' = '2304', 'the saved property keeps its unit');
select test.ok(jsonb_array_length(public.vp_form_context(:'key', :'sa') -> 'properties') = 4, 'the other unit is saved separately');

-- WhatsApp numbers need a country code; an empty number is fine.
select test.throws(
  format($$select public.vp_update_viewing(%L, %L, %L, '{"client_phone":"07700900123"}')$$, :'key', :'sa', :'vid'),
  '%country code%', 'a client number without the country code is refused');
select test.throws(
  format($$select public.vp_create_viewing(%L, %L, '{"client_name":"Nadia","client_phone":"0123","starts_at":"2030-01-07T12:00:00+04:00","property":{"title":"Act One Act Two"}}')$$, :'key', :'sa'),
  '%country code%', 'too-short client numbers are refused');
select test.ok(public.vp_update_viewing(:'key', :'sa', :'vid'::uuid, '{"client_phone":""}') ->> 'client_phone' = '', 'the client number is optional');
select test.ok(public.vp_update_viewing(:'key', :'sa', :'vid'::uuid, '{"client_phone":"+44 7700 900123"}') ->> 'client_phone' = '447700900123', 'a full international number is kept as digits');
select test.ok(public.vp_set_status(:'key', :'sa', :'vid'::uuid, 'confirmed') ->> 'status' = 'confirmed', 'agent can mark confirmed');
select test.throws(format($$select public.vp_set_status(%L, %L, %L, 'banana')$$, :'key', :'sa', :'vid'), '%Unknown status%', 'unknown statuses are rejected');

-- ------------------------------------------------------------ arrival, feedback, cancel
select test.ok(public.vp_viewing_action(:'key', :'tok', 'arrived') ->> 'arrived_at' is not null, 'client checks in');
select test.ok(public.vp_viewing_action(:'key', :'tok', 'feedback', 'Loved the view', null, 'interested') ->> 'feedback_rating' = 'interested', 'feedback after arriving');
select test.ok(public.vp_get_viewing(:'key', :'tok') ->> 'status' = 'completed', 'feedback completes the viewing');
select test.ok(public.vp_viewing_action(:'key', :'tok', 'cancel', 'changed my mind') ->> 'status' = 'completed', 'a completed viewing cannot be cancelled');

-- flood protection on the third viewing
reset role;
select token as tok3 from viewpass.viewings where id = :'vid3' \gset
set role anon;
select public.vp_viewing_action(:'key', :'tok3', 'late', '', (g % 100) + 1) from generate_series(1, 200) g \g /dev/null
reset role;
select test.ok((select count(*) from viewpass.viewing_events where viewing_id = :'vid3') = 80, 'activity log is capped at 80 entries');
set role anon;

select test.ok(public.vp_viewing_action(:'key', :'tok3', 'cancel', 'Travelling') ->> 'status' = 'cancelled', 'client cancels');
select test.ok(public.vp_viewing_action(:'key', :'tok3', 'confirm') ->> 'status' = 'cancelled', 'a cancelled viewing cannot be confirmed');

select test.ok(public.vp_viewing(:'key', :'sa', :'vid3'::uuid) ->> 'cancelled_by' = 'client', 'agent sees who cancelled');
select test.ok(public.vp_set_status(:'key', :'sa', :'vid3'::uuid, 'scheduled') ->> 'cancelled_by' is null, 'agent can reopen');
select test.ok(public.vp_archive_property(:'key', :'sa', :'pid'::uuid), 'agent archives a property');
select test.ok(jsonb_array_length(public.vp_form_context(:'key', :'sa') -> 'properties') = 3, 'archived properties leave the list');
select test.ok(public.vp_get_viewing(:'key', :'tok') #>> '{property,title}' is not null, 'existing links keep working after archiving');
select test.ok(public.vp_delete_viewing(:'key', :'sa', :'vid3'::uuid), 'agent deletes a viewing');
select test.ok(public.vp_get_viewing(:'key', :'tok3') is null, 'a deleted viewing''s link is dead');

-- ------------------------------------------------------------ sign-out and account removal
select test.ok(public.vp_sign_out(:'key', :'sa'), 'agent signs out');
select test.throws(format($$select public.vp_me(%L, %L)$$, :'key', :'sa'), '%Sign in%', 'a signed-out session is dead');

reset role;
delete from viewpass.agents where phone = '971501112222';
select test.ok((select count(*) from viewpass.viewings) = 0 and (select count(*) from viewpass.properties) = 0
               and (select count(*) from viewpass.sessions s join viewpass.agents a on a.id = s.agent_id where a.phone = '971501112222') = 0,
  'removing the account removes its data');

select 'ALL DATABASE TESTS PASSED';
