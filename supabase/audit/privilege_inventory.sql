-- Issue #74: read-only catalog inventory; execute with psql, NOT pgTAP test runner.
-- Run against the disposable local Supabase database. This script never changes state.
-- Example:
--   docker exec -i supabase_db_jinglebuddy psql -X -U postgres -d postgres -v ON_ERROR_STOP=1 < supabase/audit/privilege_inventory.sql

\pset pager off
\pset format unaligned
\pset tuples_only on

SELECT jsonb_pretty(jsonb_build_object(
  'generated_at', transaction_timestamp(),
  'database', current_database(),
  'server_version', current_setting('server_version'),
  'postgrest_runtime', jsonb_build_object(
    'db_schemas', current_setting('pgrst.db_schemas', true),
    'db_extra_search_path', current_setting('pgrst.db_extra_search_path', true)
  ),
  'schemas', (
    SELECT coalesce(jsonb_agg(jsonb_build_object(
      'name', n.nspname,
      'owner', pg_get_userbyid(n.nspowner),
      'acl', coalesce((
        SELECT jsonb_agg(jsonb_build_object(
          'grantee', CASE WHEN a.grantee = 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee) END,
          'privilege', a.privilege_type,
          'grantable', a.is_grantable
        ) ORDER BY a.grantee, a.privilege_type)
        FROM aclexplode(coalesce(n.nspacl, acldefault('n'::"char", n.nspowner))) AS a
      ), '[]'::jsonb)
    ) ORDER BY n.nspname), '[]'::jsonb)
    FROM pg_namespace AS n
    WHERE n.nspname IN ('public', 'private')
  ),
  'relations', (
    SELECT coalesce(jsonb_agg(jsonb_build_object(
      'schema', n.nspname,
      'name', c.relname,
      'kind', c.relkind,
      'owner', pg_get_userbyid(c.relowner),
      'rls_enabled', c.relrowsecurity,
      'rls_forced', c.relforcerowsecurity,
      'acl', coalesce((
        SELECT jsonb_agg(jsonb_build_object(
          'grantee', CASE WHEN a.grantee = 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee) END,
          'privilege', a.privilege_type,
          'grantable', a.is_grantable
        ) ORDER BY a.grantee, a.privilege_type)
        FROM aclexplode(coalesce(c.relacl, acldefault(
          CASE WHEN c.relkind = 'S' THEN 'S'::"char" ELSE 'r'::"char" END, c.relowner
        ))) AS a
      ), '[]'::jsonb),
      'effective', jsonb_build_object(
        'anon_select', CASE WHEN c.relkind IN ('r','p','v','m','f') THEN has_table_privilege('anon', c.oid, 'SELECT') END,
        'anon_insert', CASE WHEN c.relkind IN ('r','p','f') THEN has_table_privilege('anon', c.oid, 'INSERT') END,
        'anon_update', CASE WHEN c.relkind IN ('r','p','f') THEN has_table_privilege('anon', c.oid, 'UPDATE') END,
        'anon_delete', CASE WHEN c.relkind IN ('r','p','f') THEN has_table_privilege('anon', c.oid, 'DELETE') END,
        'authenticated_select', CASE WHEN c.relkind IN ('r','p','v','m','f') THEN has_table_privilege('authenticated', c.oid, 'SELECT') END,
        'authenticated_insert', CASE WHEN c.relkind IN ('r','p','f') THEN has_table_privilege('authenticated', c.oid, 'INSERT') END,
        'authenticated_update', CASE WHEN c.relkind IN ('r','p','f') THEN has_table_privilege('authenticated', c.oid, 'UPDATE') END,
        'authenticated_delete', CASE WHEN c.relkind IN ('r','p','f') THEN has_table_privilege('authenticated', c.oid, 'DELETE') END,
        'service_role_select', CASE WHEN c.relkind IN ('r','p','v','m','f') THEN has_table_privilege('service_role', c.oid, 'SELECT') END
      )
    ) ORDER BY n.nspname, c.relname), '[]'::jsonb)
    FROM pg_class AS c
    JOIN pg_namespace AS n ON n.oid = c.relnamespace
    WHERE n.nspname IN ('public', 'private')
      AND c.relkind IN ('r','p','v','m','S','f')
  ),
  'policies', (
    SELECT coalesce(jsonb_agg(jsonb_build_object(
      'schema', schemaname, 'table', tablename, 'name', policyname,
      'command', cmd, 'roles', roles, 'permissive', permissive,
      'using', qual, 'with_check', with_check
    ) ORDER BY schemaname, tablename, policyname), '[]'::jsonb)
    FROM pg_policies
    WHERE schemaname IN ('public', 'private')
  ),
  'functions', (
    SELECT coalesce(jsonb_agg(jsonb_build_object(
      'schema', n.nspname,
      'name', p.proname,
      'arguments', pg_get_function_identity_arguments(p.oid),
      'result', pg_get_function_result(p.oid),
      'language', l.lanname,
      'owner', pg_get_userbyid(p.proowner),
      'security_definer', p.prosecdef,
      'configuration', p.proconfig,
      'acl', coalesce((
        SELECT jsonb_agg(jsonb_build_object(
          'grantee', CASE WHEN a.grantee = 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee) END,
          'privilege', a.privilege_type,
          'grantable', a.is_grantable
        ) ORDER BY a.grantee, a.privilege_type)
        FROM aclexplode(coalesce(p.proacl, acldefault('f'::"char", p.proowner))) AS a
      ), '[]'::jsonb),
      'effective_execute', jsonb_build_object(
        'anon', has_function_privilege('anon', p.oid, 'EXECUTE'),
        'authenticated', has_function_privilege('authenticated', p.oid, 'EXECUTE'),
        'service_role', has_function_privilege('service_role', p.oid, 'EXECUTE')
      )
    ) ORDER BY n.nspname, p.proname, pg_get_function_identity_arguments(p.oid)), '[]'::jsonb)
    FROM pg_proc AS p
    JOIN pg_namespace AS n ON n.oid = p.pronamespace
    JOIN pg_language AS l ON l.oid = p.prolang
    WHERE n.nspname IN ('public', 'private')
  ),
  'triggers', (
    SELECT coalesce(jsonb_agg(jsonb_build_object(
      'schema', n.nspname, 'table', c.relname, 'trigger', t.tgname,
      'function_schema', pn.nspname, 'function', p.proname, 'enabled', t.tgenabled
    ) ORDER BY n.nspname, c.relname, t.tgname), '[]'::jsonb)
    FROM pg_trigger AS t
    JOIN pg_class AS c ON c.oid = t.tgrelid
    JOIN pg_namespace AS n ON n.oid = c.relnamespace
    JOIN pg_proc AS p ON p.oid = t.tgfoid
    JOIN pg_namespace AS pn ON pn.oid = p.pronamespace
    WHERE NOT t.tgisinternal AND n.nspname IN ('public', 'private')
  ),
  'roles', (
    SELECT coalesce(jsonb_agg(jsonb_build_object(
      'name', r.rolname, 'superuser', r.rolsuper, 'inherit', r.rolinherit,
      'can_login', r.rolcanlogin, 'bypass_rls', r.rolbypassrls,
      'memberships', coalesce((
        SELECT jsonb_agg(jsonb_build_object(
          'granted_role', parent.rolname, 'admin_option', m.admin_option,
          'inherit_option', m.inherit_option, 'set_option', m.set_option
        ) ORDER BY parent.rolname)
        FROM pg_auth_members AS m
        JOIN pg_roles AS parent ON parent.oid = m.roleid
        WHERE m.member = r.oid
      ), '[]'::jsonb)
    ) ORDER BY r.rolname), '[]'::jsonb)
    FROM pg_roles AS r
    WHERE r.rolname IN ('anon','authenticated','service_role','authenticator','postgres','supabase_admin')
  ),
  'default_privileges', (
    SELECT coalesce(jsonb_agg(jsonb_build_object(
      'schema', coalesce(n.nspname, '(all schemas)'),
      'owner', pg_get_userbyid(d.defaclrole),
      'object_type', d.defaclobjtype,
      'acl', (
        SELECT coalesce(jsonb_agg(jsonb_build_object(
          'grantee', CASE WHEN a.grantee = 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee) END,
          'privilege', a.privilege_type,
          'grantable', a.is_grantable
        ) ORDER BY a.grantee, a.privilege_type), '[]'::jsonb)
        FROM aclexplode(d.defaclacl) AS a
      )
    ) ORDER BY n.nspname NULLS FIRST, d.defaclrole, d.defaclobjtype), '[]'::jsonb)
    FROM pg_default_acl AS d
    LEFT JOIN pg_namespace AS n ON n.oid = d.defaclnamespace
    WHERE n.nspname IN ('public', 'private') OR d.defaclnamespace = 0
  )
)) AS privilege_inventory;
