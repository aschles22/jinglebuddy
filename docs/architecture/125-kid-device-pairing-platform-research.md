# Issue #125 — Kid-device pairing platform and UX research

**Status:** Repository-grounded recommendation for the child/Kid Mode pairing work in #59. Research/documentation only; no implementation, dependency, hosted configuration, or production changes.

## Executive recommendation

Build the first pairing experience as a **responsive web flow**, not a native-app assumption:

1. The unpaired Kid Mode browser creates and displays a short-lived QR challenge.
2. An adult opens JingleBuddy on a separate, already-authenticated browser/device and scans the QR using the device's native camera/QR handler when available. The QR opens a JingleBuddy HTTPS approval route.
3. The adult reviews a minimal device description and explicitly approves the exact request for the active household.
4. The child device polls/retrieves the approved state and claims the request, receiving the device credential only in a secure, HttpOnly cookie.
5. If scanning or camera handoff is unavailable, the adult can enter a **separate, server-issued, high-entropy one-time pairing code** in the authenticated parent flow. Do not shorten or humanize the existing 32-byte bearer token without a separately designed verifier, expiry, and strict attempt limits.

The current repository is a Next.js App Router web application, not a native iOS/Android application. The dependency list contains no QR generation/scanning package, and the inspected source has no service worker, web-app manifest, push-notification integration, or notification inbox. There is no basis to assume native camera APIs, app links, push delivery, or a background process.

## 1. What the repository actually supports today

Inspected the current `main` implementation, including `package.json`, `app/kid/page.tsx`, `app/parent/page.tsx`, `app/api/devices/*`, `lib/supabase/device-pairing-registry.ts`, and the architecture/data-inventory documents.

| Area | Observed state | Consequence |
| --- | --- | --- |
| Client platform | Next.js 16 App Router + React 19 + TypeScript; responsive browser pages | Treat web browser as the current supported client. Native iOS/Android behavior is not established. |
| Kid Mode | `app/kid/page.tsx` is a client-side prototype using seeded/local state | Pairing entry point is not implemented; do not treat current child picker as authenticated Kid Mode. |
| Parent UI | `app/parent/page.tsx` is a prototype; server-backed parent auth/context primitives exist separately | Parent approval must be added to an authenticated server-backed surface, not the prototype gate. |
| Pairing server | #121 provides request, approve, claim, inventory, revoke, cancel, and rename routes/RPCs | Reuse the server protocol and its authorization boundaries; do not create a second token system. |
| Pairing client | No QR dependency or pairing client flow found in `package.json` or inspected UI | QR rendering and any optional scanner are new client work in #124, after API contract confirmation. |
| Installation identity | Server requires a persistent URL-safe `installationId` (40–64 chars); #121 stores only its hash and uses it to supersede requests | Client generation/persistence is still required. It is a supersession key, not proof of identity or authority. |
| Notifications | No app notification subsystem, push subscription, service worker, or notification vendor integration found | “Notify all active adults” has no existing delivery channel to reuse. This remains an explicit implementation decision. |
| Device metadata | Current inventory includes display name, intended mode, created/last-seen/revoked timestamps and approving adult ID | Platform/type/app-version display needs a small, privacy-reviewed metadata contract if it is still desired. |

The README and data inventory describe the existing app as a fictional-data prototype; browser localStorage is not a secure credential store. Do not store pairing tokens or device credentials in localStorage.

## 2. QR and camera capability assessment

### QR display

QR display is compatible with the current browser architecture. #124 can render a QR code in the child browser using a small, maintained client-side encoder dependency, subject to the founder's normal dependency approval. The QR should encode only the short-lived pairing reference needed to start approval—not a durable device credential, household credential, child ID, or adult identity.

The current server token is 32 random bytes encoded base64url and is single-use/short-lived. The current approval endpoint needs the request ID and token, while the authenticated server derives the approving adult and verifies active household membership. The QR payload should therefore carry only the request reference and one-time token (or an HTTPS URL containing them in a fragment); it must not make the household ID an authority-bearing value.

### Camera scanning

- `getUserMedia()` is broadly available in modern browsers, but requires a secure context (HTTPS) and user permission. Permission can be denied, no camera may be present, and device/browser policy can block access. See [MDN: MediaDevices.getUserMedia](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia).
- The native `BarcodeDetector` API is **not Baseline** and is unavailable in some widely used browsers. It is not a safe sole implementation path for QR scanning. See [MDN: BarcodeDetector](https://developer.mozilla.org/en-US/docs/Web/API/BarcodeDetector) and [MDN: Barcode Detection API](https://developer.mozilla.org/en-US/docs/Web/API/Barcode_Detection_API).
- A camera scanner implemented in the page would need a maintained JS decoder fallback, explicit permission UX, camera-track shutdown on success/navigation/background, and manual-entry fallback. This adds dependencies and testing across mobile Safari, Chrome Android, desktop browsers, and embedded webviews.

**Recommendation:** Do not make an in-app camera scanner a prerequisite for the first release. Prefer the phone/tablet's built-in camera/QR handler to open a normal HTTPS JingleBuddy approval route. Keep manual code entry as the fallback. If an in-app scanner is later added, treat it as progressive enhancement with a JS decoder fallback—not a dependency on `BarcodeDetector`.

### Secure QR handoff

The QR should open an HTTPS route on the configured JingleBuddy origin. Avoid putting bearer tokens in ordinary query parameters: URLs can be copied into browser history, referrer data, access logs, analytics, and screenshots. A fragment-based payload (for example, a versioned `/pair#...` payload) avoids sending the secret in the initial HTTP request; the page must immediately parse it, remove it from the visible URL/history using the History API, keep it only in transient memory/session-scoped state, and POST it to the authenticated approval endpoint. Do not load third-party scripts, images, analytics, or other resources on that route.

The approval page must:
- require a valid adult application session and active membership at approval time;
- resolve the target household from the authenticated adult's selected household context, never from QR-provided authority;
- show a minimal, understandable device label and mode before approval;
- require an explicit adult confirmation;
- fail closed for expired, superseded, cancelled, already claimed, revoked, malformed, or cross-household requests;
- avoid logging or echoing the raw token; and
- avoid caching the page or API response.

If the adult must authenticate after scanning, the QR secret must not be lost or leaked during the auth redirect. The implementation should not rely on a query-string token surviving redirects. Prefer an authenticated adult session before scanning; otherwise define and test a narrowly scoped, same-tab continuation mechanism before shipping that path.

## 3. Device bootstrap and metadata contract

### Installation identity

The server API from #121 requires `installationId`. #124 must generate it once per browser installation using the Web Crypto API (32 cryptographically random bytes, base64url encoding) and persist it in browser-local storage. This identifier:
- is not a credential, authenticator, household selector, or authorization proof;
- is never accepted in place of the pairing token or device cookie;
- is not derived from IP address, user agent, browser fingerprint, advertising ID, or hardware serial;
- is not displayed to adults or included in QR content;
- is sent only to the pairing-request endpoint and never logged in plaintext by the application; and
- may be regenerated if browser storage is cleared, in which case the previous installation's pending request will expire naturally rather than being linked to the new identity.

The current server accepts 40–64 URL-safe characters. A 32-byte random value encoded base64url is 43 characters and satisfies that contract. Server-side storage remains a SHA-256 hash as implemented in #121. Because localStorage is accessible to same-origin JavaScript, the value must remain non-authoritative and must never be treated as a secret.

### Device metadata

Collect only what is needed to help an adult recognize the device. Recommended first-slice fields:

| Field | Source | Recommendation |
| --- | --- | --- |
| Friendly name | Adult-editable; optionally a short client suggestion | Required for human recognition; validate length and strip control characters. |
| Device type | Coarse client choice such as phone, tablet, or computer | Optional; do not infer a precise model. |
| Platform | Coarse allowlisted value such as iOS, Android, Windows, macOS, Linux, or other/unknown | Optional hint only; never use for security decisions. |
| App version | Build-provided application version | Optional; useful for support, not identity. |
| Pairing/last-seen/revocation timestamps | Server-generated | Authoritative lifecycle metadata. |
| Approving adult | Server-derived actor ID; display name resolved only through authorized household context | Do not accept from client. |

Do not collect hardware IDs, advertising IDs, persistent fingerprint attributes, full user-agent strings, precise model names, contact lists, location, or camera imagery. Do not treat a client-reported platform or name as proof of device identity. Existing #121 schema/API metadata should be extended only if #122/#123 confirm a concrete display need; use bounded enums and server-side validation.

### Household and child binding

A device is bound to one household, not one child. No child ID or household ID is needed in the unpaired device's authority-bearing bootstrap request. The adult's active household context is selected and verified server-side during approval. The resulting device credential is household-scoped; child profile selection remains a separate Kid Mode action after successful claim.

## 4. Recommended end-to-end flow

1. **Unpaired device opens Kid Mode setup.** Generate/read the persisted installation ID; ask for an optional friendly device name; call `POST /api/devices/pairing-request` with `intendedMode: "kid"`.
2. **Display challenge.** Render the QR from the one-time token/request reference and show a five-minute expiry countdown. The countdown is informational only; server expiry is authoritative. Offer refresh after expiry. A newer request from the same installation supersedes its previous pending request.
3. **Adult opens approval.** Scan with the device's native camera/QR handler or enter a separately designed fallback code in the authenticated JingleBuddy parent surface.
4. **Authenticate and review.** Require adult session + active membership. Resolve household from server-validated context. Display device name/type/platform only where available, plus the fact that this is a Kid Mode device.
5. **Explicit approval.** Approve the exact request/token. Recheck active membership and pending/expiry state inside the database transaction. Exactly one concurrent approval/claim path may succeed.
6. **Child device claims.** Poll a narrow status endpoint or attempt claim only after approval; claim is single-use. Set the opaque credential in the HttpOnly device cookie. Never expose it to JavaScript or put it in localStorage.
7. **Enter restricted Kid Mode.** Confirm server-validated Kid Mode context before showing protected child functionality. A parent-mode credential must not establish Kid Mode context, and a Kid Mode credential must not authorize parent operations.
8. **Refresh/background/revoke.** Returning to the page restores only the pending request reference and server expiry, not a longer lifetime. Revocation immediately invalidates the credential; fresh pairing is required.

### Manual fallback code

Do not display the current 43-character base64url bearer token as a human-typed code. If a short code is desired, design it as a separate verifier with sufficient entropy, a strict per-request and per-household attempt budget, server-side hashing, short expiry, one-time use, rate limiting, generic failure responses, and no secret logging. The fallback must resolve to the same exact pending request and household as the QR path. A short code is a new security surface and should be explicitly reviewed before implementation.

## 5. Notifications and audit

### Current gap

No reusable notification delivery mechanism was found in the repository. Supabase Auth email configuration is not a general transactional notification service. No push subscription, service worker, app notification center, or selected email provider is present. The #59 decision that all active adults are notified after successful pairing and revocation therefore needs a concrete channel decision before claiming that requirement is delivered.

### Recommendation

For the first implementation, prefer a **durable in-app notification record** per active adult, created transactionally with the pairing/revocation event. This avoids selecting a new external vendor or collecting push identifiers. It does require a minimal notification inbox/read API and parent UI, so #122/#123 should explicitly account for it. If that is not accepted as sufficient notification, founder approval is needed to select an email or push provider and define delivery/retry/privacy behavior before adding that integration.

Notifications should identify the event and device by friendly name, but never contain QR values, pairing tokens, device credentials, session keys, raw IPs, or unnecessary child data. Pairing/revocation success should fan out to all adults whose active membership is rechecked at event time. Failed attempts should be rate-limited and only generate an adult alert at a meaningful threshold; avoid notification spam and avoid revealing attacker-controlled details.

### Audit event

Persist a minimal event with:
- household ID and device ID;
- action (pair requested/approved/claimed, renamed, revoked, cancellation, or threshold security event);
- actor adult ID where applicable;
- server timestamp and outcome; and
- a bounded reason/category where needed.

Do not store secrets or full request bodies. Preserve minimal revocation history as already decided. Retention and household-deletion behavior must follow the approved household deletion policy and the broader data inventory; this note does not establish a new legal retention period.

## 6. Unresolved decisions and recommendations

| Decision | Options | Recommendation | Impact |
| --- | --- | --- | --- |
| Adult QR scanning | Native camera handoff; in-app camera scanner; manual-only code | Native camera handoff first, with manual fallback; defer in-app scanner | #124 can remain web-only and avoid a camera-decoder dependency. |
| QR payload transport | Query parameter; fragment; opaque short code | Versioned HTTPS URL with fragment payload, immediately stripped by the page | Avoids sending bearer secret in initial HTTP request/logs; requires careful auth continuation design. |
| Human fallback | Reuse long token; separate short code; no fallback | Separate server-verified short code only if founder approves its extra attack surface; otherwise allow native QR only and explain failure clearly | May require API/schema additions in #122. |
| Notification channel | In-app inbox; email; web push; external push vendor | Durable in-app notification records first; no new vendor now | Adds notification records/read endpoint/UI work to #122/#123. If not accepted, obtain a channel decision before implementation. |
| Device metadata | User-editable name only; coarse type/platform/version; browser fingerprint | Name + optional coarse type/platform + app version; no fingerprinting | Small metadata contract/schema change only if #123 needs it. |
| Installation identity storage | localStorage; IndexedDB; cookie | localStorage is adequate because it is a non-authoritative supersession key; never store credentials there | #124 must implement persistent 32-byte random ID; clearing storage creates a new installation. |
| Authentication timing | Scan then authenticate; authenticate then scan | Prefer adult authenticated before scan; test any continuation after auth separately | Prevents QR secret loss/leak during magic-link redirects. |

Founder approval is required before adding a new dependency or selecting a notification provider, and for any new product decision not already settled in #59.

## 7. Delivery implications

### #122 — child-device APIs

- Reuse the #121 pairing primitives/routes where possible, but keep child workflow ownership distinct from parent-device business policy in #85.
- Make the child request path explicitly create `intendedMode: "kid"`; do not allow client choice to turn the child UI into a parent-device enrollment surface.
- Add or confirm a narrow way for the child device to learn approval state without exposing the token or household inventory.
- Confirm the install identity, refresh/supersession, approval-time membership recheck, claim, expiry, replay, concurrency and cross-household tests.
- Decide whether durable in-app notification records are included; do not claim notifications are implemented without a delivery/read path.
- Add coarse metadata only if needed by the parent inventory acceptance criteria.

### #123 — parent inventory/management UI

- Display only server-returned device metadata and lifecycle state.
- Distinguish Kid Mode devices from parent devices.
- Include active/revoked history and minimal actor/time details; no secrets.
- If #122 adds in-app notifications, display them through the same authenticated parent context.

### #124 — Kid Mode QR setup UI

- Generate/persist the installation ID using Web Crypto + localStorage.
- Request a five-minute Kid Mode challenge, render QR, show expiry, refresh after expiry, and recover pending status after background/return.
- Keep tokens transient; never write them or the device credential to localStorage, analytics, logs, or URLs that send them in HTTP requests.
- Use native camera handoff as the primary parent scan path; add manual fallback only after the separate short-code contract is approved.
- Claim only after adult approval and transition only after server-confirmed Kid Mode credential validation.

### Related ownership

- [#59](https://github.com/aschles22/jinglebuddy/issues/59): settled child-device product policy.
- [#121](https://github.com/aschles22/jinglebuddy/pull/121): merged shared pairing protocol and household-scoped device operations.
- [#122](https://github.com/aschles22/jinglebuddy/issues/122): child-device server APIs and lifecycle.
- [#123](https://github.com/aschles22/jinglebuddy/issues/123): parent-facing child-device inventory.
- [#124](https://github.com/aschles22/jinglebuddy/issues/124): child-facing QR setup.
- [#85](https://github.com/aschles22/jinglebuddy/issues/85): parent-device business workflows; do not move child UX here.
- [#75](https://github.com/aschles22/jinglebuddy/issues/75): shared adult identity/session/device credential primitives.
- [#67](https://github.com/aschles22/jinglebuddy/issues/67), [#76](https://github.com/aschles22/jinglebuddy/issues/76), and [#44](https://github.com/aschles22/jinglebuddy/issues/44): separate release, operational, security/privacy and data-inventory gates.

## 8. Sources and limits

### Repository sources inspected

- `package.json`, `README.md`, `AGENTS.md`
- `app/kid/page.tsx`, `app/parent/page.tsx`
- `app/api/devices/pairing-request/route.ts`, `app/api/devices/pairing-claim/route.ts`
- `lib/supabase/device-pairing-registry.ts`
- `docs/architecture/device-pairing.md`
- `docs/architecture/kid-mode-request-boundary.md`
- `docs/architecture/session-device-lifecycle.md`
- `docs/architecture/parent-device-trust-and-pin-recovery.md`
- `docs/compliance/data-inventory.md`

### Platform references

- [MDN — MediaDevices.getUserMedia()](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia): camera access is broadly available but requires a secure context and user permission.
- [MDN — BarcodeDetector](https://developer.mozilla.org/en-US/docs/Web/API/BarcodeDetector): limited availability; not a cross-browser foundation.
- [MDN — Barcode Detection API](https://developer.mozilla.org/en-US/docs/Web/API/Barcode_Detection_API): browser compatibility must be checked before relying on native QR detection.

### Limits

This is a source/repository and platform-capability assessment, not device-lab QA. No physical iOS/Android/browser matrix was executed. No dependency was installed, no application behavior was changed, no hosted Supabase or production configuration was accessed, and no real household/child data was used.
