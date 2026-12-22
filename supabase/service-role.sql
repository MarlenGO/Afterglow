-- Права для серверного (секретного) ключа: нужны, чтобы сайт мог регистрировать людей без писем.
grant usage on schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
grant execute on all functions in schema public to service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to service_role;
