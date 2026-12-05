-- Roomi: explicit service-role table grants.
-- New Supabase projects do not grant DML on public tables to service_role by
-- default. The trusted server (admin client, cron, webhooks) needs full access;
-- RLS still protects every end-user role.

grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

alter default privileges in schema public
  grant all on tables to service_role;
alter default privileges in schema public
  grant all on sequences to service_role;

grant usage on schema app to service_role;
grant select on all tables in schema app to service_role;

alter default privileges in schema app
  grant select on tables to service_role;
