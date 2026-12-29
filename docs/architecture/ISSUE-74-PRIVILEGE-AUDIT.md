# Issue #74: privilege verification

## Scope

Local-only, read-only database privilege inventory and pgTAP regression checks. Extends the RLS work in PRs #91, #95 and #96. Does not implement API authorization or change migrations, grants or policies.

## Execution

1. On the local Supabase stack run `npx supabase test db` for the pgTAP suite. Record output, including failed assertions, before claiming success.
2. Run `psql 'postgresql://postgres:postgres@127.0.0.1:54322/postgres' -X -v ON_ERROR_STOP=1 -f supabase/audit/privilege_inventory.sql` in local development only. The inventory is deliberately outside `supabase/tests/` because it does not produce TAP output. Do not copy local database passwords into public logs or use this URL against hosted environments.
3. Compare actual views/functions/default privileges and exposed schemas against the approved baseline. Unexpected objects require investigation, not automatic deletion. Catalog results must be reviewed before marking audit complete.

## Expected baseline and review gates

- Eight application tables with RLS, seven SELECT policies, no direct client writes, and `household_devices` server-only.
- No unexpected public views or RPC-callable functions. Three expected private trigger functions, with no client EXECUTE privileges.
- Inspect `SECURITY DEFINER`, `search_path`, effective grants, default ACLs, schema USAGE and BYPASSRLS roles. SQL checks are regression guards, not a security certification.
- Confirm hosted Supabase API exposed-schema settings separately; local catalog inspection cannot prove hosted exposure.
- Independent server/API authorization and service-role bypass tests remain separate work. Founder review and production gates remain open.
