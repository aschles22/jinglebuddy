# Local parent sign-in and device pairing

> **Local only.** Everything here uses a Supabase stack on your own computer and synthetic data. Never enter real names, emails or household details. None of these commands can target a hosted project, and none may be changed to.

## Prerequisites

- Node.js 24+ (`nvm use`), then `npm ci`.
- Docker, running on this computer. On Windows, use Docker Desktop with WSL integration turned on for Ubuntu.
- Free ports 3000 and 54320–54329.

## Start

```bash
npm run local:setup   # start Supabase, apply migrations, write .env.local, seed
npm run local:dev     # app at http://127.0.0.1:3000\n# or npm run dev       # app at http://localhost:3000
```

Both `http://127.0.0.1:3000` and `http://localhost:3000` are supported for local development. Magic links return to the same hostname that requested them; the two hostnames have separate browser cookies, so keep a test session on one address rather than switching mid-session. `127.0.0.1` remains the canonical address used by `local:dev`. The first run downloads images and takes several minutes.

`local:setup` writes these to the untracked `.env.local`, from `supabase status`: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SITE_URL`.

Seeded data:

| Item | Value |
| --- | --- |
| Adult | `parent@jinglebuddy.test` |
| Household ID | `11111111-1111-4111-8111-111111111111` |
| Child | nickname `Snowflake` |

## Sign in

1. Open http://127.0.0.1:3000/sign-in (or http://localhost:3000/sign-in if you started with `npm run dev`) and enter the seeded email.
2. Open the local mail inbox at http://127.0.0.1:54324. No real email is sent.
3. Click the link in the message **in the same browser profile** that asked for it.

## Trust the first device

A new device is normally approved from a trusted one, so the first needs a local command.

Until the parent app screens (PR #137) are merged, run this in the browser console on the same local app address you used to sign in:

```js
const post = (path, body) =>
  fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
    .then(async (r) => console.log(r.status, await r.json()));
const installationId = crypto.randomUUID().replaceAll("-", "") + crypto.randomUUID().replaceAll("-", "");
await post("/api/devices/pairing-request", { intendedMode: "parent", installationId });
```

With PR #137, use **Create pairing request** on `/parent` instead.

Within 5 minutes, approve it in a terminal:

```bash
npm run local:trust-device -- <requestId>
```

Then claim it in the same browser (`post("/api/devices/pairing-claim", { token: "<token>" })`, or **Check approval and finish pairing**).

The command only approves the request. The credential is issued and validated by the same code as any other device. It refuses if the household already has a trusted parent device.

## Pair a second device

Open a separate browser profile (a private window works) as device B.

1. **B:** create a pairing request as above. No sign-in is needed.
2. **A** (signed in): approve it.
   ```js
   await post("/api/parent/devices/pairing-approve", {
     householdId: "11111111-1111-4111-8111-111111111111", requestId: "<requestId>", token: "<token>" });
   ```
3. **B:** claim it with `post("/api/devices/pairing-claim", { token: "<token>" })`.

## Reset and reseed

```bash
npm run local:seed    # restore the synthetic records; keeps devices and sessions
npm run local:reset   # wipe the local database, then seed
npx supabase stop     # stop the stack
```

After a reset, clear site data for the hostname you used (`127.0.0.1` or `localhost`) in each browser profile.

## Check the whole flow

`npm run test:local` **resets the local database**, then signs in through the mail inbox, pairs two devices, recovers the parent PIN across them and revokes one. Stop `local:dev` first. CI runs it on every pull request.

## Troubleshooting

- **No email:** check the address is the seeded one (unknown addresses get the same response) and that the inbox at port 54324 is up.
- **"That link may be invalid":** open the link in the profile that requested it, and request a new one if it was already used.
- **"Local-only safety check failed":** a shell variable or `.env*` file points somewhere other than this computer, or Docker is using a remote daemon.
- **Trust command "Not approved":** the request expired, was replaced, or a trusted device already exists. Use `local:reset` to start over.
- **Container not found:** run `npm run local:setup`.
