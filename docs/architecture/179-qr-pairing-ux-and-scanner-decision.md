# Issue #179 — QR pairing UX and scanner decisions

**Status:** Founder-approved and implemented for local/DEV. Native camera handoff, `qrcode` generation, fragment tokens, and copy-link fallback are in the application. This is not production authorization.

## Executive decision

For the first complete pairing release, **do not build an in-app camera scanner**. Use the phone/tablet's native camera or operating-system QR handler to open a JingleBuddy HTTPS approval route. Generate QR images locally in the browser with the MIT-licensed `qrcode` package. Provide a copy/paste pairing-link fallback that uses the same high-entropy, short-lived server challenge; do not invent a second short-code credential system.

Apply the same interaction pattern to both flows:

- **Child device:** the unpaired Kid Mode browser displays a QR; an already-authenticated, trusted parent device scans it and explicitly approves.
- **Second parent device:** the newly authenticated but untrusted parent browser displays a QR; a different, already-trusted parent device scans it and explicitly approves.
- Magic-link authentication establishes adult identity, never device trust. The requesting device cannot approve itself.

This is the lightest solution: no camera permission code, no video stream lifecycle, no QR decoder dependency, no third-party QR service, and no additional server-side short-code verifier.

## Decisions

### D1 — QR generation: use `qrcode` (MIT), loaded only on pairing screens

Use the established `qrcode` npm package (MIT) for local QR generation. It supports browser and Node environments and can generate QR output without sending the payload to an external service. Load it only when a pairing screen is rendered (dynamic import/code-split) so ordinary parent and Kid Mode routes do not pay the bundle cost.

- Package: https://www.npmjs.com/package/qrcode
- Repository: https://github.com/soldair/node-qrcode
- License: MIT.
- Current published package version observed during research: 1.5.4.
- Bundlephobia reports approximately 23 kB minified / 8.6 kB minified + gzipped; dynamically loading it keeps that cost off non-pairing routes.
- No hosted QR-generation API, external image URL, analytics, or third-party QR rendering service.

The package is mature and widely used, but its last published version is not recent and it has three dependencies. That is acceptable for the narrow, stable task of encoding a QR symbol; pin the selected version, review its transitive dependencies/license, and include it in the normal dependency/security inventory. I also compared `qrcode-generator` (MIT, zero runtime dependencies, approximately 7 kB gzipped), which is slightly smaller, but its maintenance signal is weaker/inactive and it exposes a lower-level API. The roughly 1.6 kB gzip saving is not worth preferring the less actively maintained option for a security-adjacent pairing surface. If `qrcode` build output or Cloudflare Worker compatibility proves problematic, reassess before merge rather than silently substituting another package.

### D2 — Camera scanning: native device camera handoff; no in-app scanner in MVP

A QR displayed on one device should be scanned by the camera app or OS QR handler on the other device. The QR opens a normal JingleBuddy HTTPS route. JingleBuddy does not request camera permission or run a video stream in this release.

This removes the most fragile cross-browser surface. Browser camera access via `getUserMedia()` is broadly available, but still requires HTTPS/secure context and explicit permission, and can fail because of denial, missing hardware, browser policy, or lifecycle changes. The native `BarcodeDetector` API is not Baseline and must not be the sole decoder.

Platform references:
- https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia
- https://developer.mozilla.org/en-US/docs/Web/API/Barcode_Detection_API
- https://developer.mozilla.org/en-US/docs/Web/API/BarcodeDetector

The app should explain the simple action: “Open your device's camera and scan this code with your trusted device.” No camera permission prompt is part of the JingleBuddy flow.

### D3 — QR payload: versioned HTTPS route with a URL fragment

Encode a versioned JingleBuddy HTTPS URL whose one-time secret is carried in the fragment, not a query parameter. The landing page must:

1. Parse and validate the payload shape client-side without treating it as authority.
2. Immediately remove the fragment from the visible URL/history using the History API.
3. Keep the secret only in transient memory for the single approval POST.
4. Never log, persist, echo, or send the secret to analytics, third-party scripts, referrers, or ordinary request URLs.
5. Require the normal authenticated, trusted parent-device session and active household membership before presenting the approval action.
6. Ask for explicit approval of the exact pending request. The server remains authoritative for request mode, household, expiry, single-use, membership and replay checks.

If the scanned route is opened in a browser that is not already a trusted parent device, do not preserve the QR secret across a magic-link redirect or silently upgrade the browser. Strip/discard the secret and explain that the adult must sign in on a trusted device and scan again. This avoids creating a fragile secret-continuation mechanism across email/browser handoffs.

### D4 — Fallback: copy/paste the same pairing link; no short code

Provide a “Copy pairing link” action and a clearly labelled paste-link fallback in the authenticated parent approval flow. The pasted value is the same versioned HTTPS link/fragment payload as the QR. This is a transfer convenience, not a new credential format.

Do **not** turn the existing 32-byte random bearer token into a short human-readable code. A short code would require a new verifier contract, sufficient entropy, server-side hashing, per-request and per-household attempt budgets, rate limiting, generic failures, expiry, replay protection and additional abuse tests. It creates more security and backend work than this MVP needs.

Do not require users to type the long token character by character. The fallback is copy/paste. If a later product requirement proves that short codes are necessary, create a separate Security & authorization decision before implementation.

### D5 — Keep child and parent pairing authority separate

The UI can share a QR renderer and a neutral “scan or paste pairing link” presentation component, but must not merge the two domain flows:

- Child-device request: server-fixed Kid Mode intent; approval by an authenticated active household adult on a trusted parent device.
- Parent-device request: server-fixed parent intent; approval by a different eligible trusted parent device, with the parent-device rules in #75/#85/#135/#147.
- A request's server-recorded mode is displayed and checked. A child approval endpoint must reject parent-mode requests, and a parent approval endpoint must reject child-mode requests.
- QR possession, installation IDs, browser metadata and client-supplied household selectors never establish identity, membership or device trust.

### D6 — Accessibility and recovery behavior

- QR is never the only way to transfer the request: offer copy-link/paste-link.
- Provide a visible text action and keyboard-accessible copy/paste input; announce copy success/failure to assistive technology.
- Pairing status and expiry are conveyed in text, not color alone. The countdown is informational; server expiry is authoritative.
- Include explicit states for creating, waiting for approval, approved/claiming, expired, superseded, cancelled, rejected, invalid link, already used, offline, and recoverable server failure.
- Allow refresh/resume without creating an uncontrolled stream of requests; use server idempotency/resume semantics.
- No QR secret in localStorage/sessionStorage, ordinary query strings, telemetry, error reports or logs.
- On success, clear transient QR state. Stop polling and discard secrets on cancel, expiry, navigation or terminal error.

## Scanner-library comparison

| Option | License / cost | Strengths | Concerns | Decision |
| --- | --- | --- | --- | --- |
| Native camera/OS QR handoff | Built into supported devices; no JingleBuddy dependency | Lowest app complexity; opens HTTPS route directly | Depends on user's camera/OS QR support; must validate on real devices | **Use for MVP** |
| `BarcodeDetector` | Native browser API; no package | No decoder bundle where available | Not Baseline; unavailable in some major browsers; still requires camera stream handling | Do not rely on it |
| `qrcode-generator` (generator only) | MIT; zero runtime dependencies; about 7 kB gzipped | Slightly smaller than `qrcode` | Maintenance signal is inactive/weaker; lower-level API; only saves about 1.6 kB gzip | Do not select over `qrcode` |
| `qr-scanner` (Nimiq) | MIT; README reports about 16.3 kB gzipped fallback | Small; worker-based; native detector optimization | No recent release activity; not a good new dependency to adopt without a maintainer/maintenance check | Do not select |
| `html5-qrcode` | Open source; package listing currently MIT | Convenient camera/file UI and broad feature set | Project README says it is in maintenance mode / seeking new owners; larger surface than QR-only need | Do not select |
| `@zxing/browser` | MIT; npm package reports zero runtime dependencies and a recent 0.2.1 release | Browser camera APIs and QR reader; more current release activity than the older QR-only options | Pulls in the ZXing ecosystem; underlying `@zxing/library` states maintenance mode; broader decoder than needed | Keep as a future candidate only |
| `jsQR` | Apache-2.0; zero runtime dependencies | Small conceptual surface; decodes image pixel data | Does not manage camera; requires custom video/canvas loop and lifecycle; no recent release | Do not select |

References:
- https://github.com/nimiq/qr-scanner
- https://github.com/mebjas/html5-qrcode
- https://www.npmjs.com/package/@zxing/browser
- https://www.npmjs.com/package/@zxing/library
- https://github.com/cozmo/jsQR

If an in-app scanner becomes a real requirement, reopen the choice with current release/maintenance, bundle-size, license, iOS Safari and Android Chrome evidence. Do not automatically install one of the candidates above.

## Journey map

### Child device → trusted parent

1. Child opens pairing setup on an unpaired browser.
2. Client reuses or creates its random installation identifier (a supersession key only, never an authenticator).
3. Server creates/resumes a five-minute, single-use Kid Mode request. A new request supersedes the old one.
4. Child screen displays QR, expiry status and copy-link fallback.
5. Adult opens the camera/QR handler on a different, already-trusted parent device.
6. JingleBuddy approval route validates the request with the server and displays the requesting device's safe, minimal description and target household.
7. Adult explicitly approves or cancels.
8. Child device learns the server-confirmed outcome and claims the request; only the device credential cookie establishes restricted Kid Mode context.

### New parent browser → existing trusted parent

1. Adult follows the magic link and authenticates on a new browser.
2. Server resolves adult identity, household context and device trust.
3. If untrusted, the browser creates/resumes one parent-device request and routes directly to the pairing screen (#180).
4. The screen explains that sign-in did not trust this browser; it displays QR, expiry and copy-link fallback.
5. A different, already-trusted parent device scans the QR or opens the pasted link.
6. That device reviews the request and explicitly approves it under the parent-device policy.
7. The new browser completes its server-validated claim and becomes trusted only after approval.
8. Refresh/back/forward resumes the same pending request rather than creating duplicate requests.

No trusted parent device, no household context, multiple ambiguous household contexts, expired/revoked requests, or network failure must produce an explicit safe recovery state; never guess the household or allow self-approval.

## Implementation ownership and next steps

No new issue is required. Keep work with the existing stack owners:

- **#124 — Frontend:** child-side request, QR display, copy-link fallback and state UX.
- **#149 — Frontend:** trusted-parent approval screen, native camera handoff landing route, paste-link fallback, explicit review/approve/cancel.
- **#180 — Frontend:** after magic-link callback, create/resume parent request and route directly to QR/pairing screen; magic-link authentication never trusts the browser.
- **#122 — Backend & data:** maintain server-authoritative request mode, expiry, supersession, one-time consumption, claim and idempotent resume. No short-code verifier.
- **#85 / #75 — Backend & data + Security & authorization:** preserve parent-device request/approval semantics and distinct trust authority.
- **#175 / #148 — Testing:** test the full two-browser journeys, copy/paste fallback, malformed/expired/replayed/wrong-mode links, cross-household attempts, no-self-approval, refresh/resume and revocation. Add physical iOS Safari and Android Chrome evidence only when actually run on devices.

### Test matrix

Automated tests should cover QR payload encode/decode contract, fragment removal before any approval request, no secret in query/request logs/telemetry, malformed payload rejection, correct request-mode enforcement, server-side expiry and replay rejection, approval only from an eligible trusted device, and copy/paste fallback equivalence.

Manual device validation should include current iOS Safari camera QR handoff and Android Chrome/Google Camera handoff, plus desktop copy/paste. Record OS/browser versions and observed behavior. This research did not execute physical-device tests; no physical compatibility claim is made.

## Sources and limitations

- Existing repository decision record: [Issue #125 research merged in PR #126](https://github.com/aschles22/jinglebuddy/pull/126), including the existing web-only platform assessment, secure QR fragment recommendation, server-authoritative pairing protocol and native camera handoff recommendation.
- Browser camera and QR detection platform behavior: MDN links above.
- Package/license/maintenance statements were checked against the linked project READMEs and npm package pages on 2026-12-31.

This is a recommendation for the founder to accept or revise. It does not authorize dependency installation, implementation outside the already approved local DEV pairing work, hosted changes, production deployment, or external testing.
