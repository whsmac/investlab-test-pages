-- Read-only catalog check; does not query auth.users or user records.
begin read only;
select jsonb_build_object(
'postgres_major',current_setting('server_version_num')::int/10000,
'target_table_exists',to_regclass('public.investlab_research_snapshots_v1') is not null,
'target_function_exists',to_regprocedure('public.investlab_research_payload_valid_v1(jsonb)') is not null,
'auth_users_exists',to_regclass('auth.users') is not null,
'auth_uid_exists',to_regprocedure('auth.uid()') is not null,
'auth_jwt_exists',to_regprocedure('auth.jwt()') is not null,
'roles',(select jsonb_agg(jsonb_build_object('name',rolname,'bypassrls',rolbypassrls,'superuser',rolsuper,'public_usage',has_schema_privilege(rolname,'public','USAGE'),'public_create',has_schema_privilege(rolname,'public','CREATE')) order by rolname) from pg_roles where rolname in ('anon','authenticated','service_role')),
'public_tables',(select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind in ('r','p')),
'public_rls_tables',(select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind in ('r','p') and c.relrowsecurity),
'auth_users_id_uuid',(select exists(select 1 from information_schema.columns where table_schema='auth' and table_name='users' and column_name='id' and data_type='uuid')),
'auth_uid_return',pg_get_function_result(to_regprocedure('auth.uid()')),
'auth_jwt_return',pg_get_function_result(to_regprocedure('auth.jwt()'))) as preflight;
rollback;
