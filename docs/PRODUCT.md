# Product overview

## What JingleBuddy is

JingleBuddy (working name; not legally cleared) is a parent-first Christmas family adventure for households with children approximately ages 4–10. It connects useful offline family activity with a playful seasonal experience.

**Core loop:** parent assigns a mission → child completes and submits it → parent approves or requests a redo → approved points are awarded once → household progress unlocks North Pole locations.

The product should make everyday helping feel joyful, not turn family life into an endless engagement loop.

## Current approved experience

The homepage is the approved **two-gift** entry page:

- **For Grown-Ups** opens the parent prototype at `/parent`.
- **Kid Mode** opens the child prototype at `/kid`.

The earlier three-entry concept, including an About/FAQ gift, is not the approved homepage scope. Keep the room artwork and two gift assets currently used by the homepage in `public/landing/`.

## Mission-loop MVP

The first vertical slice is:

1. Parent creates and assigns a mission with a positive point value.
2. Child sees assigned missions and submits completion.
3. Submission becomes **Pending Approval**; no points are awarded yet.
4. Parent approves or requests a redo.
5. Approval awards points once and updates household progression.
6. A threshold unlocks a North Pole location and a brief celebration.

The detailed behavior and acceptance criteria live in [mission-loop-mvp.md](../product/requirements/mission-loop-mvp.md).

The wishlist, Santa tracker, offline sync, payments, relative sharing, and advanced seasonal features are not part of the first mission-loop build. Treat them as separate future work, not implied commitments.

## Experience and visual direction

- Warm, nostalgic storybook Christmas atmosphere.
- Color palette:

  | Color | Code | Use |
  | --- | --- | --- |
  | Pine green | `#1E4D3B` | Primary brand color, headers, For Grown-Ups gift |
  | Cranberry red | `#A62C2B` | Kid Mode gift, primary calls to action |
  | Warm cream | `#F5EFE1` | Backgrounds, cards, gift tags |
  | Antique gold | `#C8A24A` | Ribbons, point badges, unlocked milestones |
  | Kraft paper | `#C9B294` | Secondary cards, subtle borders |
  | Hearth wood | `#6E4E37` | Wood, borders, accents |
  | Espresso ink | `#2C221B` | Body text |

- Text on cream uses espresso ink or pine green. Avoid pure black or white backgrounds and flashing animation.
- Shared brand, separate experiences: grown-up pages and Kid Mode are a matched pair, like the two homepage gifts, but keep distinct looks. Do not restyle Kid Mode to match the grown-up header and cards, or the reverse. Green gift identifies For Grown-Ups; cranberry gift identifies Kid Mode.
- Friendly, simple child-facing language and clear parent-facing explanations.
- Celebrate effort and kindness. Never use shame, punishment, coercive streaks, fake urgency, or claims that Santa is watching children.
- Support keyboard navigation, readable contrast, and reduced motion.

## Privacy and child safety

- Adults are the account owners and control settings, sharing, and any future billing.
- Use non-identifying child nicknames, simple avatars, and points. Avoid child emails, passwords, real names, birth dates, photos, and voice recordings.
- No child-facing ads, behavioral trackers, social feeds, chat, child-to-child discovery, or retail links.
- Parent approval is required before points are credited.
- A parent PIN is an interface gate only. Real authentication, server-side authorization, household isolation, and server-side persistence do not exist in this prototype; local browser persistence is described below.
- Do not add real child data or external processing of child-entered content.

See the [data inventory](compliance/data-inventory.md), [authorization threat model](compliance/authorization-threat-model.md), and [privacy review checklist](compliance/privacy-review-checklist.md). These are planning documents, not legal opinions or completed security reviews.

## Current implementation boundaries

The application uses Next.js App Router, React, TypeScript, and Tailwind CSS. The parent and kid experiences use fictional seeded household/profile data. Mission rules are modeled in local TypeScript functions.

**Prototype progress is persisted in browser localStorage on the same device/browser profile** (see `lib/persist.ts`). It is not a server database, is not encrypted by the app, does not sync across devices, and is not production persistence. The app has no real sign-in, server-side authorization, payment flow, analytics, or approved public product launch. The prototype accepts mission text input; do not enter real family or child information.

## Future exploration

Issue [#28](https://github.com/aschles22/jinglebuddy/issues/28) and its related discovery issues concern possible future public information architecture, adult login, and referral concepts. They authorize discovery only; they do not authorize implementation of routes, authentication, referrals, tracking, or data collection.

The fireplace animation and optional ambience idea is separately tracked as a proposal in [#35](https://github.com/aschles22/jinglebuddy/issues/35). It is not part of the current homepage implementation.
