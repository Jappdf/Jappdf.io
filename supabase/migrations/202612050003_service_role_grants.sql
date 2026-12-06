-- Grant service_role full access to public schema objects so Edge Functions work
-- even when "Grant API access to new tables automatically" was disabled on project creation.

grant usage on schema public to service_role;
grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
