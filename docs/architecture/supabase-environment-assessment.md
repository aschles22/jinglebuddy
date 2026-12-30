# Supabase development environment assessment

**Reviewed:** 2026-12-29 (founder Dashboard verification completed after PR #101).  
**Scope:** Read-only assessment for Issue #72. Dashboard values below were verified by the founder. No project settings, plan, region, secrets, schema, grants, policies, Auth configuration, or deployment settings were changed.

## 1. Environment decision

The existing Supabase project is development-only. The existing Cloudflare Worker/OpenNext deployment is a development preview, not production. Continue using synthetic fixtures only.

- **Development:** retain the existing project and local Supabase stack for implementation. The hosted project is not approved as a target for further migrations, grants, policies, functions, or Auth setting changes by this assessment.
- **Production:** create a separate Supabase project and hosting configuration before any friends-and-family beta or real household data. Production provisioning, region selection, plan purchase, migrations, secrets, and access configuration each require separate explicit founder approval.
- **Staging:** defer a separate staging project until release cadence, team size, or operational risk justifies the cost and maintenance.
- **Region:** do not assume the current development region is suitable for production. Supabase does not support changing a project's region in place; a move requires a new project and data migration. Select the production region before provisioning it.

## 2. Current project — read-only verified state

Connected Supabase project inspection on 2026-12-29 confirmed:

| Item | Observed value |
|---|---|
| Organization | JingleBuddy |
| Organization plan | Free |
| Project | aschles22's Project |
| Project ref | ikcboieuwfsluwxmdpfr |
| Project status | ACTIVE_HEALTHY |
| Region | us-east-1 (US East / N. Virginia) |
| Postgres | 17.12.0.012 (Postgres 17) |
| Projects visible in connected account | One |
| Public application tables | Eight |
| Rows in each application table | Zero |
| RLS | Enabled on all eight application tables |
| FORCE ROW LEVEL SECURITY | Disabled on all eight tables |
| RLS policies | None on the eight application tables |
| Grants to anon, authenticated, service_role | None on the eight application tables |
| Edge Functions | None deployed |
| Migration history | 20261229182643 and 20261229212015 |

The hosted project therefore contains the initial schema, but not the later local RLS policy/grant migration. The merged PR #91 is source-controlled/local-CI work; it has not been applied to this hosted project. The current hosted database remains unexposed to the client roles through table grants and has no application RLS policies. Do not infer that a merged migration has been deployed.

The database catalog was inspected with read-only queries. The application tables contain zero rows; this is not a production or real-household-data environment.

## 3. Auth and redirect configuration

The following values were verified by the founder in the Supabase Dashboard on 2026-12-29. The connected project tools do not independently expose these Auth/SMTP settings:

| Setting | Founder-reported observation | Assessment |
|---|---|---|
| Site URL | `http://localhost:3000` | Verified saved development URL. Keep aligned with the local development callback; change only as part of an explicitly reviewed environment-specific Auth configuration. |
| Additional redirect URLs | None | Verified empty allowlist. Add only exact callback URLs when the corresponding application callback route exists; no wildcard redirects. |
| Email send rate | 2 per hour | Built-in hosted email service limit as reported; not suitable for arbitrary external tester delivery. |
| SMS send rate | 30 per hour | Reported setting; SMS is not the approved adult sign-in direction. |
| Sign-in requests | 150 per 5 minutes | Reported provider limit. |
| Token requests | 30 per 5 minutes | Reported provider limit. |
| Anonymous users | 30 per hour | Reported setting; anonymous auth is not part of the approved adult-only model. |
| Signup requests | 30 per 5 minutes | Reported provider limit. |
| Web3 signups | 30 per 5 minutes | Reported provider limit; not in product scope. |
| Minimum/resend interval | 60 seconds | Founder-reported label/value; exact setting label remains unconfirmed. |
| Custom SMTP | SMTP settings page located; custom SMTP is not configured | Intentionally deferred to Issue #80. No provider/domain has been selected or credentials configured. |

Supabase's built-in email service is for testing and restricts delivery to organization team-member addresses. The current documentation says custom SMTP is required to send to arbitrary addresses and raise email throughput. The production checklist recommends custom SMTP for transactional Auth email and documents a default custom-SMTP rate limit of 30 new users/hour. Issue #80 remains deferred until a verified sending domain and provider are selected.

**Important distinction:** Supabase Auth provider rate limits do not protect application-level PIN verification endpoints. Issue #75 must implement its own server-side PIN rate limiting and lockout.

The founder has now verified the Site URL, empty redirect allowlist, email/SMS/provider rate limits, and resend interval in the Dashboard. Custom SMTP settings were located and confirmed unconfigured. These observations document the current development baseline only; re-check the environment-specific callback and Auth settings before enabling live authentication or external onboarding.

## 4. Plan, availability, recovery, and cost implications

The organization and current development project remain on the Free Plan. The founder has confirmed that Free is sufficient for the current pre-alpha development and synthetic-data workflow. Supabase's current Production Checklist states:

- Free Plan projects with low activity over a seven-day period may be paused. Pro avoids inactivity pausing.
- Database backups are not available for download on Free Plan projects.
- Backup retention and point-in-time recovery options depend on plan/add-ons; PITR is a separately priced add-on.
- Custom SMTP is recommended for reliable transactional Auth email.
- Paid-plan features, quotas, and support should be evaluated before selecting a production plan.

This assessment does not select a production tier or quote a future monthly cost because no production project, compute size, add-ons, or email provider has been selected. Free remains sufficient for development now. A separate research ticket, [Issue #102](https://github.com/aschles22/jinglebuddy/issues/102), will compare current plans, limits, backup/recovery capabilities, workload scenarios, and expected production costs before a production decision. Before production provisioning, obtain a current cost estimate for the chosen organization, region, compute, backup/PITR requirements, and expected usage, then make a separate founder decision. Do not create a project or enable paid features from this assessment.

## 5. Secrets and configuration boundaries

Required values belong in the appropriate hosting/Supabase secret stores, never in source control or browser-exposed `NEXT_PUBLIC_*` variables:

- Supabase project URL and publishable key: client configuration as appropriate.
- Supabase secret/service-role key: server-only secret storage; never client code, preview artifacts, logs, or source control.
- SMTP credentials: Supabase Auth custom SMTP secret/configuration only, after Issue #80 approval.
- Any server-side session, PIN, or device-credential secrets: server-side secret storage with documented rotation and access controls.

Do not paste secret values into issues, PRs, source files, or ChatGPT.

## 6. Decisions and approval gates

| Topic | Current decision / remaining gate |
|---|---|
| Current project purpose | Development only. |
| Development database use | Local synthetic testing is approved. Any further hosted database change needs its own explicit approval naming this exact project and change set. |
| Production separation | Separate production project required before friends-and-family beta or real household data. |
| Production region | Open decision; choose before creating production project. |
| Staging | Deferred unless operational needs justify it. |
| Plan and recovery | Free Plan is sufficient for current development. Production plan, cost, and backup/PITR requirements will be researched in #102 and operationalized through #76 before a separate founder decision. |
| Auth Site URL and redirects | Dashboard-verified Site URL is `http://localhost:3000`; additional redirect allowlist is empty. Revisit exact environment-specific callback URLs when the callback route exists and before live auth. |
| Auth rate limits | Dashboard-verified values captured above; re-check before live auth or external onboarding. |
| SMTP/domain | Deferred to Issue #80; no domain purchase/provider subscription/configuration authorized. |
| Real data / external testers | Not authorized by this assessment. |
| Production deployment | Not authorized. |

## 7. Sources and review notes

Official Supabase documentation reviewed 2026-12-29:

- Production Checklist: https://supabase.com/docs/guides/deployment/going-into-prod
- Project regions: https://supabase.com/docs/guides/platform/regions
- Auth rate limits: https://supabase.com/docs/guides/auth/rate-limits
- Testing Auth flows / built-in email service: https://supabase.com/docs/guides/auth/testing-auth-flows
- Custom SMTP: https://supabase.com/docs/guides/auth/auth-smtp
- Database backups: https://supabase.com/docs/guides/platform/backups

Supabase changelog review: https://supabase.com/changelog.md. Recent breaking changes reviewed did not identify a relevant change to the existing Postgres/RLS environment assessment. The CLI v3 local-by-default behavior remains relevant to keeping local commands separate from hosted changes.

This is an operational environment assessment, not a security certification, legal/privacy review, or approval to change hosted resources.
