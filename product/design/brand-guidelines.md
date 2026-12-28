# JingleBuddy Brand & Visual Design Guidelines

- **Status:** Draft (v1.0) — Aligned with `PROD-001` v0.2 & Landing Splash Mockup (`landing-splash-desktop-v1.jpeg`)
- **Brand Tagline:** *Small missions. Big Christmas magic.*
- **Reference Mockup:** `product/design/mockups/landing-splash-desktop-v1.jpeg`

## 1. Visual Direction: Mid-Century Storybook Realism
**Core aesthetic:** 1950s–1960s *Little Golden Book* illustration meets warm, nostalgic holiday postcards. Hand-painted gouache texture, cozy tungsten firelight, crisp illustrated outlines, and subtle paper grain—never flat corporate SaaS or hyper-saturated neon.

### Do / Don't
- **Do:** Use soft ink outlines, warm layered textures (wood grain, kraft paper, linen ribbon, stone hearth), subtle starlight/snowflake accents, and generous, tactile tap targets for ages 4–10.
- **Don't:** Use stark `#000000` black or clinical `#FFFFFF` white backgrounds, glossy 3D plastic renders, flashing/blinking animations, or "surveillance" imagery (no stern Santa watching you).

## 2. Color Palette (Tailwind v4 Tokens)

| Role | Token Name | Hex (Target) | Usage |
| :--- | :--- | :--- | :--- |
| **Primary Dark** | `pine-green` | `#1E4D3B` | Walls, headers, "For Grown-Ups" gift box, primary brand anchor |
| **Primary Accent** | `cranberry-red` | `#A62C2B` | "Kid Mode" gift box, stockings, holiday berries, primary CTAs |
| **Background / Surface** | `warm-cream` | `#F5EFE1` | Gift tags, banners, card surfaces, readable text backgrounds |
| **Highlight / Metallic** | `antique-gold` | `#C8A24A` | Ribbons, brass bells, stars, point badges, unlocked milestones |
| **Neutral Warm** | `kraft-paper` | `#C9B294` | "About & FAQ" parcel, secondary cards, subtle borders |
| **Wood / Structural** | `hearth-wood` | `#6E4E37` | Tables, window frames, borders, dark body copy accents |
| **Deep Ink** | `ink-espresso` | `#2C221B` | High-contrast body text (WCAG AA compliant on cream) |

## 3. Typography

- **Display / Logo Wordmark:** Warm, slightly whimsical mid-century serif (e.g., *Fraunces*, *Cooper Light*, or *Berkshire Swash* fallback). Used for the `JingleBuddy` wordmark and major storybook headings.
- **Taglines & Section Headers:** Friendly humanist serif or rounded serif (*Lora* / *Fraunces* regular).
- **UI Body & Labels:** Clean, high-legibility rounded sans-serif (*Nunito* or *Quicksand*) so ages 6–8 early readers and parents on mobile can scan missions quickly.
- **Gift Tag / Kiosk Action Labels:** Bold uppercase condensed sans or clean hand-lettered style (`FOR GROWN-UPS`, `KID MODE`, `ABOUT & FAQ`) with generous padding.

## 4. Signature UI Motifs ("The 3 Presents" Architecture)
The landing page anchors the brand around three distinct tactile entry points:
1. **For Grown-Ups (`/parent`)** — Pine green box with starburst gold foil & satin gold ribbon. Serious, warm, trustworthy.
2. **Kid Mode (`/login?next=/kid` or `/kid`)** — Cranberry red box with snowflakes, holly, jingle bells & twine. Playful, inviting, pre-reader friendly.
3. **About & FAQ (`/about`)** — Kraft/tartan plaid parcel with cranberry twine & wax seal. Cozy, transparent, privacy-first.

## 5. Voice & Tone
- **Warm & Encouraging:** Celebrate effort, kindness, and teamwork (*"Sent to Elf Inspection!"*, *"Waiting for Grown-Up Check"*).
- **Never Coercive:** No guilt, no streak-shaming, no "Santa is watching you."
- **Simple for Kids, Clear for Parents:** Short, joyful phrases in Kid Mode; crisp, transparent privacy and workflow copy on the Parent Dashboard and About/FAQ pages.

## 6. Motion & Accessibility
- **Gentle Ambient Magic:** Subtle shimmer on the Kid Mode bow or slow drifting snow outside the window only.
- **Reduced Motion:** Always respect `prefers-reduced-motion: reduce` by swapping animations for static highlights and simple fades.
- **Contrast:** All text inside cream tags/cards must use `#2C221B` or `#1E4D3B` to preserve readable contrast.

## 7. Prompt Anchor for Future Nano Banana Assets
Include this base style suffix when generating matching UI screens, avatars, or North Pole map zones:
> *mid-century 1950s Little Golden Book gouache illustration, warm cozy Christmas lighting, subtle paper grain, hand-painted ink outlines, palette of pine green (#1E4D3B), cranberry red (#A62C2B), warm cream (#F5EFE1), and antique gold (#C8A24A), friendly nostalgic storybook realism, no neon, no modern flat vector*
