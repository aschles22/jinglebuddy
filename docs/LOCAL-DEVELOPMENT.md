# Local parent sign-in and device pairing

> **Local only.** Everything here uses a Supabase stack on your own computer and synthetic data. Never enter real names, emails or household details. The bootstrap commands are guarded against hosted Supabase URLs and remote Docker daemons.

## Prerequisites

- Node.js 24+ (`nvm use`), then `npm ci`.
- Docker, running on this computer. On Windows, use Docker Desktop with WSL integration turned on for Ubuntu.
- Free ports 3000 and 54320–54329.

## Start

```bash
npm run local:setup   # start Supabase, apply migrations, write .env.local, seed
npm run local:dev     # app at http://127.0.0.1:3000
# or npm run dev       # app at http://localhost:3000
```

Both `http://127.0.0.1:3000` and `http://localhost:3000` are supported for local development. Cookie-authenticated mutations require a matching `Origin` header; a missing or foreign Origin is rejected. See `docs/architecture/csrf-origin-policy.md`. The Next.js dev server explicitly allows both hostnames for dev-only assets and HMR; restart the dev server after changing `next.config.ts`. This setting does not affect production builds or the Cloudflare Worker. Magic links return to the same hostname that requested them; the two hostnames have separate browser cookies, so keep a test session on one address rather than switching mid-session. `127.0.0.1` remains the canonical address used by `local:dev`. The first run downloads images and takes several minutes.

`local:setup` writes these to the untracked `.env.local`, from `supabase status`: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `NEXT_PUBLIC_SITE_URL`. It also sets `JINGLEBUDDY_LOCAL_PARENT_EMAIL` to the synthetic adult seed address; the sign-in page uses this only outside production and leaves the field editable.

Seeded data:

| Item | Value |
| --- | --- |
| Adult | `parent@jinglebuddy.test` |
| Household ID | `11111111-1111-4111-8111-111111111111` |
| Child | nickname `Snowflake` |

## Sign in

1. Open http://127.0.0.1:3000/sign-in (or http://localhost:3000/sign-in if you started with `npm run dev`).
2. The local synthetic adult email is prefilled. It remains editable.
3. Submit **Email me a sign-in link**.
4. Open the local mail inbox at http://127.0.0.1:54324. No real email is sent.
5. Click the link in the **same browser profile and hostname** that asked for it. A successful sign-in returns to `/parent` on that same host; the parent page still enforces adult session, active household membership, and trusted-device requirements. Repeat the journey separately on the other supported hostname if you need to confirm both.

## Trust the first device

A new device is normally approved from an existing trusted device, so the first device needs a one-time local-only bootstrap approval. The request and claim still use the normal in-app workflow.

1. Sign in on the first browser profile and open `/parent`.
2. Under **Pair this parent device**, choose a display name and click **Create pairing request**.
3. Copy the displayed **Request ID**. Keep the one-time token private; the token is needed to finish pairing on this same browser.
4. In the WSL terminal, run the local-only approval command:

```bash
npm run local:trust-device -- <requestId>
```

5. Return to the same browser and click **Check approval and finish pairing**.
6. If no parent PIN is set yet, use **Set a parent PIN**. After that, Parent home does not keep an always-visible PIN field. Sensitive actions open a PIN modal; after verification the original action continues. The PIN is not required merely to open Parent home.
7. Under **Mission management**, optional starter templates can fill the create form. Edit the title or points if needed, or ignore the list and create a custom mission. Template values live in `lib/mission-templates.ts`.

The command approves only the pending, unexpired first parent-device request when the household has no trusted parent device. It does not issue or expose the device credential; the browser completes the claim through the normal application endpoint. It refuses if a trusted parent device already exists.

## Pair a second parent device

Use two separate browser profiles (a private window works). Both profiles sign in independently using the synthetic adult account.

1. **Device B:** sign in, open `/parent`, and click **Create pairing request** under **Pair this parent device**. Copy the Request ID and one-time token. Keep the token private.
2. **Device A:** while signed in and already paired, open `/parent`. Under **Approve another parent device**, enter B's Request ID and one-time token, then click **Approve parent device**.
3. **Device B:** return to its pairing request and click **Check approval and finish pairing**.
4. **Device A:** confirm B appears under **Trusted parent devices**. You can rename B or revoke its access from this section. The currently active device cannot revoke itself.

The pairing request expires. If it does, create a new request from B. Do not paste pairing tokens into browser consoles or share them in logs/issues.

## Repeatable local test and reset

Use this sequence whenever a previous session, pairing, or mail message could contaminate the next run:

1. Stop the Next.js dev server if it is running.
2. Reset and reseed the local stack:

```bash
npm run local:reset   # wipe the local database, then seed the synthetic household
```

3. Clear site data for **both** `127.0.0.1` and `localhost` in every browser profile used for testing. The two names are different cookie origins.
4. Empty the local mail inbox at http://127.0.0.1:54324, or delete messages there before requesting a new link.
5. Start the app again with either `npm run local:dev` or `npm run dev`.
6. Open only one loopback hostname in a given browser profile. Do not request a magic link on one name and open it on the other.

`npm run local:seed` restores the synthetic adult, household and child without wiping devices or sessions. Use `local:reset` when you need a clean pairing and sign-in state. `npx supabase stop` stops the stack.

`npm run test:local` performs this reset automatically, then signs in through the mail inbox on both supported hostnames, pairs two devices, recovers the parent PIN and revokes one. It also checks that an unknown magic-link email gets the same check-email redirect as a registered address, and that a paired Kid Mode device cannot call parent mission or device routes. It then runs the isolated two-browser Playwright parent acceptance against the same local app. Stop the interactive dev server first.

## Distinguishing app defects from Next.js HMR

These are different layers:

| What you see | Likely layer | What to do |
| --- | --- | --- |
| Browser URL changes, `/parent` bouncing to `/sign-in`, or a magic link landing on `/?code=` | Application auth or navigation | Capture the URL sequence and treat it as an app defect. |
| Terminal warning `Blocked cross-origin request to Next.js dev resource /_next/hmr` | Dev-server HMR origin policy | Confirm you are on `localhost` or `127.0.0.1`, restart `next dev`, and keep using one hostname per tab. |
| `[HMR] connected` in the browser console, followed by a one-time refresh after you edit a file | Expected development reload | Ignore unless the page continues navigating after the edit is idle. |
| Repeated `GET /` lines in the Next.js terminal while two tabs or both hostnames are open | Mixed sessions or HMR reconnects | Reproduce in one tab on one hostname before filing an app bug. |

HMR never grants or removes a parent session. A signed-out visit to `/parent` redirecting once to `/sign-in?next=%2Fparent` is expected. Continued bouncing after that is not.

## Reset and reseed

```bash
npm run local:seed    # restore the synthetic records; keeps devices and sessions
npm run local:reset   # wipe the local database, then seed
npx supabase stop     # stop the stack
```

After a reset, clear site data for the hostname you used (`127.0.0.1` or `localhost`) in each browser profile.

## Check the whole flow

`npm run test:local` **resets the local database**, then signs in through the mail inbox on both `127.0.0.1` and `localhost`, pairs two devices, recovers the parent PIN across them and revokes one. It then runs Playwright with two isolated browser contexts against the same local stack. Stop `local:dev` first. CI runs it on every pull request.

## Manual two-browser parent acceptance

Use two isolated browser profiles and only synthetic data. Record the date, commit, profiles, and pass/fail for each step.

1. `npm run local:reset`, clear site data for both loopback hosts, then start `npm run local:dev`.
2. Profile A on `http://127.0.0.1:3000`: sign in from the local mail inbox, trust the first device with `npm run local:trust-device -- <requestId>`, and open `/parent`. Confirm **Parent PIN** is the first section on Parent home.
3. Profile A: set a parent PIN, then verify it. Confirm Parent home did not ask for a PIN merely to sign in. Approving a device, revoking a device, approving PIN recovery, and awarding mission points require a fresh 5-minute PIN check. Sign out and Sign out everywhere do not. Repeat a pairing request from Profile B on `http://localhost:3000` and confirm it is not rejected for Origin. Confirm Profile A sees that request under **Pending device registrations**.
4. Click **Forgot parent PIN?** and confirm `/parent/recovery` opens immediately, with no prototype `1234` gate.
5. Profile B: sign in independently. Confirm Profile A stays signed in.
6. Pair Profile B from Profile A by scanning the QR code with Profile A's device camera, pasting the pairing link, or using the request ID and token fallback. Confirm the confirmation code matches on both screens. If the 5-minute step-up has expired, enter the PIN when asked and confirm the approval retries.
7. Start PIN recovery on A, complete a fresh magic-link sign-in on B, verify the PIN on B, approve on B, and replace the PIN on A.
8. Verify the PIN on A, then revoke B from A. Confirm B is blocked on the next protected parent action and A remains usable. Confirm Parent home shows a notification and, in local DEV, Mailpit received a security email.
9. Sign out on A, then sign in again with a magic link. Confirm A returns straight to trusted Parent home without pairing again. Sign out everywhere on A, sign in again, and confirm device trust remains. Revoke B and confirm B must pair again.
10. Open `/kid` while unpaired. Confirm only pairing is shown. Pair a child device, assign a mission, submit it from Kid Mode, approve or redo on Parent home, and confirm the child sees the result and points once.
11. Leave `/parent` open for 60–75 minutes, then perform a protected action. The adult session should renew rather than bounce to sign-in.
12. Check the browser console, network responses, and local logs: pairing tokens, device credentials, PINs, and session keys must not appear.

The 60–75 minute renewal check is a founder manual step. Automated coverage confirms that `/parent` and `/api/parent/*` now run the session-refresh proxy.

## Real-phone QR pairing on a local network or tunnel

A phone cannot open `http://127.0.0.1:3000` or `http://localhost:3000` on this computer. Use one of these local-only approaches. Do not change production config, hosted Auth settings, or default `allowedDevOrigins`.

1. Keep the default loopback setup for ordinary desktop testing.
2. For a phone on the same Wi-Fi, find this computer's LAN address, then add **only** that origin to the untracked `.env.local`:

```bash
# Example only. Use your actual LAN address. Do not commit this file.
NEXT_PUBLIC_SITE_URL=http://192.168.1.20:3000
JINGLEBUDDY_DEV_EXTRA_ORIGINS=http://192.168.1.20:3000
```

3. Restart the app bound to all interfaces so the phone can connect:

```bash
npx next dev -H 0.0.0.0 -p 3000
```

4. `allowedDevOrigins`, CSRF Origin checks, and magic-link callback origins read `JINGLEBUDDY_DEV_EXTRA_ORIGINS` only when `NODE_ENV` is not production. Production still accepts only `NEXT_PUBLIC_SITE_URL`.
5. Native phone cameras often require HTTPS for some QR handlers. If the camera will not open an `http://` LAN URL, use a temporary HTTPS tunnel to this computer and put that HTTPS origin in the same two variables. Restart after changing them. Magic-link callbacks keep that HTTPS origin; they do not rewrite an allowlisted tunnel host to `http://`.
6. Open `/kid` or the unpaired parent pairing screen on one device, scan the QR with the other device's built-in camera, and confirm `/parent/pair` opens. The approval page strips the fragment, requires a trusted parent device, and never trusts a browser from the magic link alone.
7. After the phone test, remove the extra origin from `.env.local` and return to `npm run local:dev`.

## Kid device disconnect

After a parent revokes a Kid Mode device, the next Kid Mode request on that browser shows **This device was disconnected**. The revoked credential stays invalid. Choose **Start a new pairing request**, then have a trusted parent approve it with a fresh PIN step-up.

## Observed issues (local only, not currently reproducing)

These were seen during local development, closed when they stopped reproducing, and kept here so they are not forgotten if they reappear.

| Issue | Symptom | Last observed | Status |
| --- | --- | --- | --- |
| [#164](https://github.com/aschles22/jinglebuddy/issues/164) | Magic-link callback reached `/auth/callback` then redirected to `/sign-in?error=unavailable` (`registerAdultSession` returned null). | 2026-12-30 | Not reproducing after #165. Happy path (`/auth/callback` → `/parent`) confirmed on both `127.0.0.1` and `localhost`. |

If this returns, capture the RPC error from `register_adult_session` (service-role call in `lib/supabase/session-registry.ts`) and reopen or file a new issue. Do not log session keys or tokens.

## Troubleshooting

- **No email:** check the address is the seeded one (unknown addresses get the same response) and that the inbox at port 54324 is up.
- **"That link may be invalid":** open the link in the profile that requested it, and request a new one if it was already used.
- **"Local-only safety check failed":** a shell variable or `.env*` file points somewhere other than this computer, or Docker is using a remote daemon.
- **Trust command "Not approved":** the request expired, was replaced, or a trusted device already exists. Use `local:reset` to start over.
- **Container not found:** run `npm run local:setup`.
