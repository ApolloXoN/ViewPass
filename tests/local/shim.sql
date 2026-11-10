-- Local testing only.
-- A minimal stand-in for the parts of a Supabase project that ViewPass relies on:
-- the anon / authenticated / service_role roles, the "extensions" schema with
-- pgcrypto, and the default grants Supabase puts on new objects in "public".
-- Run as the cluster superuser, before the migration.

create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create role authenticator login noinherit password 'local';
grant anon, authenticated, service_role to authenticator;

-- On Supabase, migrations run as "postgres", which is NOT a superuser.
create role postgres login createrole password 'local';
grant anon, authenticated, service_role to postgres;
grant create on database :"dbname" to postgres;
grant all on schema public to postgres;
grant usage on schema public to anon, authenticated, service_role;

alter default privileges for role postgres in schema public
  grant all on tables to anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  grant all on functions to anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  grant all on sequences to anon, authenticated, service_role;

create schema extensions;
grant usage on schema extensions to postgres, anon, authenticated, service_role;
create extension if not exists pgcrypto with schema extensions;
