# Project memory: Ananta Companies platform

Read this first. It records what the project is, how it is built, the decisions made and what is still open.
Setup and operating instructions live in [README.md](README.md). Research on the old site and benchmark sites lives in
[exploration-notes.md](exploration-notes.md). **No passwords or secrets belong in this file.**

_Last updated: 2026-12-08 (buyers published)_

---

## 1. What this is

- **What:** a rebuild of **https://www.ananta.com.bd/**, the site of Ananta Companies, a Bangladesh garment and leather goods manufacturer founded in 1992.
- **Old site:** dated PHP, jQuery and Bootstrap 3.
- **Goal, in the client's words:** more "interactive, dynamic, posh" than the sister site **https://ananta-bd.com/** (Ananta Group, WordPress/Elementor).
- **Inspiration:** 14islands.com (smooth scroll, WebGL, editorial layouts) and apple.com (one message per section, scroll storytelling).
- **User brief for the build:** "admin panel 3500, website 35001, database 35002. Front-end website must be posh, interactive, dynamic and 3D-based, moved with cursor. Logo and website colour theme must match."
- **Requirements source:** `Ananta_Companies_Website_and_Admin_Panel_Functional_Requirements (1).docx`, kept outside the repo in the user's Downloads. It calls for:
  - full CRUD on every module, with role-based access enforced on the backend
  - an approval workflow and an audit log
  - a hero slider with publish windows
  - buyer logo-use approval
  - restricted investor content, with no fabricated figures
  - certificate expiry and statistics carrying a unit and period
  - media that cannot be deleted while in use
  - versioned downloads
  - enquiries with statuses and spam protection, and email that never loses the record
  - MFA and account lockout, with no shared accounts
  - SEO, legal pages, optional Bangla, and migration of the old content
  - any discrepancies to be confirmed by Ananta

## 2. Architecture at a glance

| Part | Port | Folder | Stack |
|---|---|---|---|
| Public website | 35001 | `web/` | Next.js 15.5 (App Router, JS not TS), React 19, three.js 0.174, @react-three/fiber 9, drei 10, GSAP 3 (ScrollTrigger), Lenis |
| Admin panel + REST API | 3500 | `admin/` (React 19 + Vite 6 SPA) and `server/` (Express 5) | The admin UI is served by the API: Vite middleware in dev (HMR port 35010), `admin/dist` in prod or when `ADMIN_STATIC=1` |
| Database | 35002 | `.data/pg` | Its own PostgreSQL 18 cluster, using the binaries in `C:/Program Files/PostgreSQL/18/bin`. Docker was not available. |

- **Repo shape:** an npm workspaces monorepo (`server`, `admin`, `web`) at `D:\Ananta Website`. It is **not a git repo yet**.
- **Browser traffic:** the browser only talks to 35001. `next.config.mjs` rewrites `/uploads/public/*` and `/api/public/*` to 3500.
- **Publish flow:** the API calls `POST http://localhost:35001/api/revalidate` (header `x-revalidate-secret`). That runs `revalidateTag('cms')`, and every website fetch is tagged `cms` with a 120 s fallback.

## 3. Running it

```powershell
npm run dev          # db + API/admin + website (concurrently)
npm run db:start     # / db:stop / db:status   (scripts/db.mjs, pg_ctl on .data/pg)
npm run dev:admin    # API + admin on 3500   (node --watch-path=src src/index.ts)
npm run dev:web      # Next dev on 35001
npm run db:migrate   # idempotent DDL + grants (server/src/migrate.ts)
npm run db:seed      # seed; add `-- --reset` to wipe and reseed content
npm run db:backup    # pg_dump + uploads to backups/<timestamp>/, keeps 14
npm run build        # admin/dist + Next build
```

To verify a production build of the website without disturbing the running dev server:

```powershell
$env:NEXT_DIST_DIR='.next-check'; npx next build
```

Run it inside `web/`, then delete `.next-check`.

## 4. Where the secrets are (values never go in docs or chat)

- `server/.env`:
  - `DATABASE_URL`: the `ananta_app` role, DML only
  - `MIGRATE_DATABASE_URL`: the `ananta_owner` role
  - `JWT_SECRET`, `REVALIDATE_SECRET`
  - `WEBSITE_URL`, `ADMIN_URL`
  - `SMTP_*`, which are currently empty, so email queues in `email_outbox`
- `web/.env.local`: `API_URL`, `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SITE_URL`, `REVALIDATE_SECRET` (**must equal the server's**)
- `.data/secrets.env`: PostgreSQL passwords
- `.data/admin-credentials.txt`: the first super-admin's temporary password. The default email is admin@ananta.com.bd. The account is flagged must-change-password, and MFA is required for super_admin and admin.
- All of these are git-ignored.

## 5. Brand and design system

- **Logo:** a perforated square "stamp" in steel blue with a dashed wire globe, next to the condensed monoline **ANANTA** wordmark. It is redrawn as an SVG in `admin/src/Logo.tsx`, copied to `web/components/Logo.tsx`, and exports `Mark`, `Wordmark` and `Logo`.
- **Palette:**

  | Name | Hex |
  |---|---|
  | steel | `#3A7096` |
  | steel-600 | `#2F5F82` |
  | steel-700 | `#244B68` |
  | steel-300 | `#7FA9C7` |
  | ice | `#CFE2F0` |
  | navy (website) | `#07131C` |
  | navy (admin) | `#0B1B27` |
  | navy-700 | `#10283A` |
  | graphite | `#4A4A4A` |
  | ivory (main light surface) | `#F7F5F0` |
  | paper (alternate light sections, "stone") | `#EFEBE3` |
  | porcelain (cards and tiles) | `#FBFAF7` |
  | sand | `#DDD5C8` |
  | line on light | `rgba(40,34,24,.13)` |
  | muted on light | `#6B665D` |

- **Fonts:**
  - **Newsreader Variable** serif (`--f-serif`) for `.h1`, `.h2`, `.h3`, the home hero title (with an italic second line), and the card titles on the home page
  - **Antonio** for numbers, stats, the wordmark, small labels and `.display`
  - **Manrope Variable** for body text
  - All three come from @fontsource.
- **Elegance layer (2026-12-09):** on 2026-12-09 the user asked to take ideas from their own template at `D:\December` (a "Velora" apparel site) and make the site elegant and posh, with off-white instead of pure white.
  - What was applied:
    - pure white replaced by ivory, stone and porcelain tones (the logo's steel, ice and navy are kept)
    - serif section headings
    - finer tracked eyebrows and a light lead weight
    - hairline rules under the section heads
    - the four-panel editorial hero
  - The CSS is the "Elegance layer" block at the end of `globals.css`. It overrides the earlier Antonio-uppercase headings.
  - The earlier choice (2026-12-08) had been "Antonio headlines, not serif". The user's template request superseded it for headings.
- **Motifs:**
  - the dashed globe, used in the 3D hero, the eyebrow marker and certificate chips
  - the "infinity" lemniscate thread ("Ananta" means infinite)
  - woven twill fabric
- **Website CSS:** a single `web/app/globals.css`. Key classes:
  - layout: `.wrap .sec .dark .light .white .split .sticky .grid g2/g3/g4`
  - type: `.display .h1 .h2 .h3 .h4 .eyebrow`
  - interactive pieces: `.btn` (fill-up hover), `.card`, `.unit`, `.stats`, `.plist`, `.tl`, `.marquee`
  - forms: `.fld`
  - reveal animations: `.rv`, `.rv-mask`, `.rv-img`
- **Header colour:** every section carries `data-tone="dark|light"`. The header reads the tone under itself to switch the logo and text colour, so **new sections must set `data-tone`**.

## 6. Server (`server/src`)

- **`modules.ts` is the single source of truth.** It declares 26 content modules, and it drives:
  - the DDL (`migrate.ts`)
  - generic CRUD (`crud.ts`, `/api/admin/content/:module`)
  - public visibility (`routes/public.ts`)
  - admin forms (`/api/admin/meta`)
  - **To add or change a field, edit `modules.ts` and run `db:migrate`.**
- **Field types:** string, text, richtext, int, decimal, date, datetime, bool, select, slug, url, email, phone, media, document, ref, refs, media_multi, json, keyvalue, blocks.
- **Modules:**
  - home and company: sliders, statistics, pages, milestones, people, business_units, office_locations, facilities, equipment
  - products and services: product_categories, products, service_categories, services
  - trust: buyers, certifications, awards, initiatives
  - investors: investor_contents
  - news and media: news_categories, news_articles, videos, download_documents
  - careers: vacancies
  - site structure: navigation_items, redirects
- **Governance columns on every content table:** status (draft / pending / published / unpublished / archived), sort_order, owner, review_date, created_by, updated_by, published_by, published_at, created_at, updated_at.
- **Module flags:**
  - `publishWindow`: sliders, vacancies
  - `approvalRequired`: statistics, investor_contents
  - `expiryField`: certifications, downloads
  - `restricted`: investor_contents
  - `featureFlag`: vacancies → `modules.careers_enabled`
  - `revisions`: pages, news
- **System tables:** roles, users, sessions, media_assets, enquiries, enquiry_events, audit_logs (the app role cannot UPDATE, DELETE or TRUNCATE them), revisions, site_settings, email_outbox, download_events.
- **Security:**
  - sessions: a JWT in the httpOnly SameSite=Strict cookie `ananta_sid`, backed by a sessions row; 30 min idle / 8 h absolute
  - CSRF: double-submit, with cookie `ananta_csrf` and header `x-csrf-token`
  - passwords: bcrypt cost 12; 12+ characters with upper, lower, digit and symbol
  - lockout: 5 failures locks the account for 15 min
  - TOTP MFA (otplib), with the secret AES-GCM encrypted
  - helmet, rate limits, sanitize-html, `safeUrl`, a CSV-injection guard
  - uploads: checked by magic bytes, re-encoded with sharp, webp variants at 480/960/1600/2400; private files are served only through an authenticated route
  - `can()` in `security.ts`: the `*` permission never covers restricted modules or users / roles / settings / audit / enquiries
- **Public API (`/api/public`) rules:**
  - Only published items inside their publish window are returned.
  - Buyers appear only when `approval_status='approved'`. **Their logo is nulled unless `logo_use_approved`**, which is enforced in `hydrate()`.
  - Expired certificates are hidden.
  - Downloads must be public and active, and feature flags are respected.
  - Preview tokens are JWTs that last 20 min (`?preview=`).
  - Hydrated shapes:
    - `xxx_id` media becomes `xxx: {url,width,height,alt,variants}`, and `media_id` becomes `media`
    - refs become `<base>_items`
    - documents become `{url:'/api/public/download/:id'}`
- **Public endpoints:**
  - `/site`: settings, menus, offices, legal
  - `/home`
  - `/list/:module?field=&limit&page`
  - `/item/:module/:slugOrId`: includes related data for units, news and products
  - `/search?q=`, `/redirects`, `/sitemap`, `/download/:id`
  - `POST /enquiries`, with:
    - honeypot field `website`
    - `_t` minimum fill time of 2.5 s
    - 6 submissions per 10 min
    - a CV upload as PDF or DOCX, max 5 MB, stored privately
    - a response of `{ok, reference}`
- **Email:** always written to `email_outbox` first. It is sent with nodemailer only if SMTP is configured.

## 7. Admin panel (`admin/src`)

- **Data router:** it uses react-router 7's `createBrowserRouter`, which `useBlocker` needs.
- **Login phases:** loading → login → mfa → setup (forced password change or MFA enrolment) → ready.
- **Pages:**
  - Dashboard
  - generic ListView and EditView, driven by meta, with TipTap rich text, media, refs, key-value and blocks fields
  - MediaLibrary
  - Enquiries (statuses New / Assigned / In Progress / Replied / Closed / Spam, plus notes, assignment and CSV export)
  - Users, Roles, Audit, Settings (including the email outbox), Account
- **Roles:**
  - super_admin and admin
  - publisher and editor
  - investor_officer and enquiry_officer
  - viewer
- **Blocks types** (`pages.sections`): text, image, quote, stats, cta, columns. The website renders them in `web/components/Blocks.tsx`.

## 8. Website (`web/`)

- **Data access:** `lib/api.ts` exports `api()`, `getSite()` (cached), `getList()`, `getItem()` and `pageMeta()`. The root layout's title template appends the site name, so `pageMeta` gives the bare title.
- **3D (`components/three/`):**
  - `Scenes.tsx`:
    - `GlobeScene`: fibonacci dot sphere lit near the cursor, dashed lat/long grid, arcs from Dhaka to Europe and North America, home beacon, two infinity threads, dust
    - `FabricScene`: twill shader with cursor ripple; its `stage` prop re-weaves it per process step
    - `ImageScene`: cursor bulge plus RGB shift
    - `ThreadScene`: the inner-page header background
  - `shaders.ts`: the GLSL
  - `pointer.ts`: page-wide pointer tracking, so canvases react even under text
  - `Stage.tsx`: the Canvas; pauses when off screen or `paused`, honours reduced motion
  - `LazyStage.tsx`: loads `Stage` through `next/dynamic` with ssr:false
- **Home page (`app/page.tsx`):** redesigned on 2026-12-08 after a mockup from the user, in an editorial photo style. It keeps the logo colours and Antonio headlines (the user chose this over the mockup's maroon/serif look). Sections:
  1. `home/PhotoHero.tsx`:
     - full-bleed photo rendered through `ImageScene`, which bulges toward the cursor; with no photo it shows `GlobeScene`
     - the active slide must reset `left`, `top` and `transform` (`.ph-content .hero-slide.on`), or the text shifts right of the logo. The title is sized by `min(vw, vh)` so 3-line titles never run under the header
     - `[data-depth]` layers that drift with the cursor
     - headlines rotate through the published slides (slide `theme` is no longer used on the home page)
     - two buttons and a scroll cue
     - a glass stats row: Companies (unit count), plus the statistics named Workforce, Sewing lines and Monthly capacity
  2. "Our group" (`#group`): the intro, a dashed rule with the logo, and `home/GroupCarousel.tsx`. It is a drag/scroll-snap carousel of business units; units with no cover get a generated card with a dashed globe and their short name in outline.
  3. Products: up to 4 categories (those with photos first) as tall "studio" `TiltCard`s. The white-background product shots use `mix-blend-mode: multiply` on `.prod-img`. Keep it off the `img` and keep `.prod-img` out of the translateZ layer, or the white boxes come back.
  4. Capabilities band: the photo from `home.capabilities_image`, or the 3D `FabricScene` when that is empty.
  5. Production journey: 7 tiles picked from services by icon (sample, sourcing, cutting, sewing, washing, finishing, logistics). They expand on hover; a service photo is used when it has one. On mobile they scroll horizontally.
  6. Facilities: up to 6 icon cards, one per icon, capabilities first. Icons are in `components/StepIcons.tsx`.
  7. Sustainability band: the photo from `home.sustain_image`, or the 3D globe when empty. It shows 3 initiatives that have a `metric`, plus the certifications marquee.
  8. Milestones, clients marquee, news and the fabric CTA, all unchanged. (Milestones are no longer pinned: see "Milestones auto-glide" below.)
- **Spacing and reveals (2026-12-09):** the user reported big empty gaps on the home page. Two causes:
  - Reveals fired late: threshold .18, rootMargin -8%, and a 1.1 s fade.
  - Section padding was tall: up to 180 px each side, and the bands were 92vh.
  - The fix:
    - `useInView` defaults to threshold .01 with rootMargin +6%, and once-only reveals also fire for elements already scrolled past.
    - The "Tighter rhythm" block at the end of `globals.css` sets `.sec` to 56–104 px, bands to min(78vh, 720 px), and shorter fades.
  - Don't raise these again.
- **Milestones pin bug (fixed 2026-12-09):** the user saw a long blank ivory stretch after "An infinite journey". The cause was `.page-in` on `<main>` using `animation-fill-mode: both`, which left `transform: matrix(1,0,0,1,0,0)` on `<main>`. That made `<main>` the containing block for `position: fixed`, so the GSAP pin drew the timeline about 6,800 px off screen while the pin-spacer showed empty ivory. It now uses `backwards`. Never leave a transform, filter, will-change or contain on `<main>` or any ancestor of a pinned section.
- **Products dropdown and categories (2026-12-09):**
  - The header's Products item gets a mega-dropdown. `/api/public/site` fills its `children` from the published `product_categories`: name, link `/products?category=slug`, description and image. Hovering a category shows its image.
  - A category added or reordered in Admin → Products → Categories appears there automatically. Saving revalidates the `site` tag.
  - Products appear under every category ticked in their **Categories** field. `/products?category=slug` filters by `category_ids`.
  - Added categories: Denim (8), Formal trousers (9), Sweaters & knitwear (10). The two jeans products are also tagged Denim.
  - The mobile full-screen menu shows the categories as pills under Products.
- **Product photos (2026-12-09):**
  - The user chose free **Unsplash** stock photos, and chose to swap the photos on all 53 existing products rather than hide them.
  - Media 173–211 are in category `product-stock`, titled "Stock (Unsplash): …". Photos with visible brands were skipped.
  - Leather bags rotate through 11 bag photos.
  - The old `media_id` values are saved in `.data/old-product-media.json` and `.data/old-category-media.json`. The old factory photos (media 30–82) are still in the library.
  - These are mood images, not Ananta's real products. Replace them with real product photography when available.
  - The home "What we make" cards are now full-bleed photo cards with a navy gradient (CSS block "Product category cards" at the end of globals.css). They are no longer cut-out `mix-blend-mode` shots.
- **Product detail page (2026-12-09):** at the user's request there is no dark PageHero; the page is a clean ivory two-column layout.
  - The left column is `components/ProductViewer.tsx`, a CSS-3D block with the photo on the front face, `gallery[0]` (or the mirrored photo) on the back, and 9 px edges.
  - It turns with the cursor (±23°), spins 360° on drag with inertia, has Front, Side and Back buttons, and sways when idle.
  - The right column shows breadcrumbs, the category, a serif name, the description (falling back to the category's description) and a spec list.
  - `summary` ("Buyer: …; Category: …") is deliberately **not shown** and not used as the meta description; the user asked to remove it.
  - All 10 categories now have descriptions.
- **Vintage editorial restyle (2026-12-09):** the user sent Pinterest references (a coastal linen menswear site, an "Airy blue + Navy blazer + Cream" moodboard, an autumn capsule shop) and asked for a unique, posh, vintage look with **black replaced by midnight → powder blue**.
  - **Palette:**
    - `--navy` is #1A2742 (midnight). Every rgba(7,19,28) became rgba(26,39,66).
    - `--steel` is #48668F (slate blue; the logo SVG itself is unchanged).
    - New `--powder` #BCCDE3, `--airy` #A5BDDA and `--mist` #E7EDF4.
    - `--ivory` is #F7F3EB (cream), `--paper` #EEE7DA (parchment), `--ink` #1C2840.
    - The pre-restyle CSS was not kept in the repo.
  - **The "Vintage editorial layer" block in `globals.css`:**
    - film-grain overlay (body::after)
    - powder-blue announcement strip in the header (setting `site.announcement`, items separated by |; the bar hides on scroll; `--hdr` = 76 px + `--bar` 32 px)
    - small-caps navigation with a hairline underline, small-caps buttons
    - ✦ eyebrow ornament and italic slate-blue `<em>` in headings
    - `.powder` pinstripe sections
    - hero panels in a blue duotone that turns to colour on hover
  - **Image palettes:**
    - `media_assets.palette` (jsonb) holds up to 5 hex colours from k-means. `server/src/palette.ts` computes it in `storeFile` for every new upload; the 211 existing images were backfilled.
    - The public API exposes it as `media.palette`.
    - `web/lib/palette.ts` provides `colourName` (vintage names such as Cognac, Airy blue and Navy blazer), `soften`, `swatches` and `backdrop`. `components/Swatches.tsx` renders dots or Pantone-style cards.
  - **Where the palettes appear:**
    - Product list and related cards (`.pcard`): a mounted print on a tint from the photo, an italic caption with a rule, and swatch dots.
    - Product page: an arched backdrop tinted from the photo, plus a "Colour story" of Pantone-style cards.
    - Home, after the group carousel: an **editorial product feature** on powder pinstripe (`.prod-ed`). It has a "note from the factory floor", three captioned cards (preference: denim, shirts, leather) and "The Ananta palette" swatch cards. This replaced the four full-bleed category cards. A category circle row was added above it, then removed at the user's request on the same day (its `.circ` CSS is unused).
  - Altering tables needs `npm run migrate -w server` (the app DB user cannot ALTER).
- **Hero photo panels:**
  - `home.hero_panel_1` … `home.hero_panel_4` are media settings. When at least two are set and `home.hero_image` is empty, the hero shows the panels: grayscale, colour on hover, sliding in on load. Each panel drifts at its own cursor depth (`[data-depth]`).
  - On mobile they form a 2×2 grid; the `!important` overrides the inline `--cols`.
  - The API returns them as `photos.panels`.
- **Editorial stock photos** (media 165–172, category `editorial`, titled "Editorial (stock): …"):
  - taken from `D:Decemberpublicimages` at the user's direction
  - hero panels: 165 model, 166 suit, 167 knit poncho, 168 portrait
  - 169 hangers, now the capabilities band
  - 170 forest, now the sustainability band
  - 171 suiting and 172 outerwear, not used yet
  - Deliberately skipped because they show third-party brands: `denim.jpg` (Levi's tabs), `knitwear.jpg` (printed brand tee), `rack.jpg` (store signage).
  - These are mood images, not Ananta products. Replace them with Ananta's own photography when available.
- **Home photo slots:** set in *Settings → Home* as media settings (`home.hero_image`, `home.capabilities_image`, `home.sustain_image`). The user asked on 2026-12-08 to remove the factory-floor photo (163) from the hero, so `home.hero_image` is empty and the hero shows the 3D globe until an AI or professional photo is set. Slide photos are no longer a fallback. `/api/public/home` resolves them into `photos.{hero,capabilities,sustain}` and also returns `facilities`. Other new text settings: `home.products_body`, `home.capabilities_body`, `home.journey_title`, `home.facilities_title`.
- **Photography gap:**
  - The legacy library has no posh model or campaign photos. Product shots are 973×615 on white backgrounds, and most other images are event photos.
  - AI generation through the Vercel AI Gateway (team "ShinZaiden's projects", model `bfl/flux-3.1-image`) failed on 2026-12-08 with 401 "rejected the credential", twice, and nothing was billed. The user has to grant the connector AI Gateway access before retrying.
  - Planned set (~22 images): a hero, a denim needle close-up, aerial solar roofs, 7 category portraits, 7 journey steps and 5 activity covers. Unit building slots must stay real photos.
  - Label any AI images in the media library as illustrations.
- Removed: `home/Hero.tsx` (old slider) and `home/ProductList.tsx`. `home/Process.tsx` is still used by /capabilities.
- **Other pages:**
  - about (`#leadership`)
  - business-units/[slug], products/[slug] (`?category=`), capabilities, sustainability, certifications, clients
  - news/[slug] (`?category=&page=`), media, downloads
  - careers/[slug] (needs `modules.careers_enabled`), investors (404 unless `modules.investor_enabled`)
  - contact (tabbed `EnquiryForm`, offices, Google map embed), search
  - `[slug]` for CMS pages and legal pages; `about` and `careers-intro` are reserved
  - not-found, sitemap, robots: robots disallows everything until `seo.allow_indexing` is on
- **Site-wide chrome:**
  - `SmoothScroll` (Lenis on the GSAP ticker; exposes `window.__lenis`, plus a progress line)
  - The custom `Cursor` (dot and ring) was REMOVED on 2026-12-14 at the user's request ("cursor er gol remove koro, normal cursor rakho"). The site uses the normal system cursor. Leftover `data-cursor="..."` attributes on links are harmless; do not bring the custom cursor back.
  - `Header` (hides on scroll down, full-screen menu below 1120 px)
  - `template.tsx` (steel curtain page transition)
- **`middleware.ts`:** legacy redirects from `/api/public/redirects`, cached for 60 s, matching path and query (for example `/news.php?news_id=127`).
- **Security headers:** CSP and the rest in `next.config.mjs`. The CSP only allows frames from youtube-nocookie, vimeo and google.com, for the map.

## 9. Content and migration status

- **Seeded from the old site:**

  | Item | Count |
  |---|---|
  | media | 164 |
  | slides | 3 |
  | statistics | 9 |
  | pages | 10 |
  | milestones | 9 |
  | people | 3 |
  | business units (agl, ajl, pwpl, alcl, abm, ananta-overseas / BIMPEX) | 6 |
  | offices | 4 |
  | facilities | 10 |
  | equipment | 25 |
  | product categories | 7 |
  | products | 53 |
  | service categories | 5 |
  | services | 14 |
  | buyers | 24 |
  | certifications | 10 |
  | awards | 12 |
  | initiatives | 39 |
  | news articles | 24 |
  | navigation items | 22 |
  | redirects | 42 |

- **Old-site bulk content:** seed data is in `server/seed/content.json`, and images in `server/seed/assets/`.
- **Decisions:**
  - Never fabricate figures.
  - Statistics are published but marked "Legacy website figure", with a review date set.
  - Buyers were seeded as drafts with approval pending. **On 2026-12-08 the user instructed that they be added, so all 24 are now published** (see section 9a).
  - The investor module is off.
  - News `event_date` is blank, because the old site had no dates. `publish_date` is synthetic, used only for ordering.
  - Market arcs on the globe only point to Europe and North America, matching the copy.
- **Waiting on Ananta:**
  1. Verify the statistics.
  2. Confirm the published buyer list is still current (section 9a).
  3. Review the privacy, cookie and terms drafts.
  4. Upload the 53 legacy PDFs and 1 MP4, listed in `content.json`, via Downloads and Videos.
  5. Review the new service summaries.
  6. Add news dates.
  7. Approve investor content.
  8. Supply cover photos for the units other than AGL.
- **Test data:** enquiry **#1** ("Website Test", general) was created during testing. Mark it as spam or delete it.

## 9a. Buyers / clients

- **Status:** all 24 buyers from the legacy clients page are **published**, with `approval_status = approved`.
  - The 18 that have a logo carry `logo_use_approved = true` and `display_mode = logo`.
  - The other 6 are shown as text.
  - The approval came from the user's instruction on 2026-12-08. It is recorded in each row's `approval_note`, and in `audit_logs` (action `publish`, module `buyers`, no user id because it was a scripted change).
- **With logo (18):**
  - GAP, George, H&M, Joe Fresh, Next
  - Tema (the logo shown is **LC Waikiki**, and the legacy link was lcwaikiki.com). **The user decided on 2026-12-08 to keep the name "Tema"; do not rename it.**
  - Mango Retail, Aldi, Cia Hering, Hang Ten, Kohls, Kmart Australia, Maurices, Old Navy
  - Tom Tailor, Only, 5.11 Tactical, Jack & Jones
- **Text only (6):** Walmart, Morrison, Miles, New Look, C & A, JM & A.
- **Source:**
  - names come from `server/seed/content.json` → `clients`
  - logo files are in `server/seed/assets/clients/`
  - Each logo was checked visually against its name.
- **Legacy data quirks:**
  - `walmart.jpg` in the assets is actually an LC Waikiki logo, identical to Tema's file, so Walmart has no real logo.
  - `lcwaikiki.jpg`, `gap.jpg`, `hm.jpg` and similar files are duplicates.
- **Country and market fields are empty.** They were unknown, and none were invented.
- **Where buyers appear:**
  - Home page: a two-row marquee in opposite directions, shown only when approved buyers exist.
  - `/clients`: a full-colour logo grid; the name appears on hover.
  - Business unit pages: buyers linked through `business_unit_ids`, currently none.
- **Rules still enforced:**
  - The public API hides any buyer that is not approved.
  - It nulls the logo unless `logo_use_approved` is set (`hydrate()` in `server/src/routes/public.ts`).
  - Unpublishing, or unticking logo use in the admin panel, takes effect on the site immediately.
- **To add a new buyer:** Admin panel → Buyers / clients → New.
  1. Upload the logo.
  2. Set *Approval status* to approved.
  3. Tick *Logo use approved* only once the brand has agreed.
  4. Publish.

## 10. Gotchas learned

- **Stopping the API properly:** stopping the background `npm run dev -w server` task can leave orphan `node --watch-path=src` processes holding ports 3500 and 35010.
  - To find them: `Get-CimInstance Win32_Process -Filter "Name='node.exe'"`, filtering the command line on `src/index.ts`.
  - Kill them before restarting.
- **`.env` changes need a full restart.** The watcher only reloads on `src/` changes.
- **`server/.env` corruption:** a `REVALIDATE_SECRET` line was once corrupted by a shell edit, and it silently broke revalidation.
  - Prefer scripted Node edits.
  - Check with `grep -c '^REVALIDATE_SECRET=' server/.env`.
- **Lenis owns scrolling:**
  - In browser automation, scroll with `window.__lenis.scrollTo(y, {immediate:true})`.
  - Screenshots taken right after a jump can show a stale frame; take another one.
- **React 19:** pass `inert` as a boolean, not `''`.
- **Debugging in bash:** use `curl` for API checks. Pages under `/api/public` need the website or API running.
- **Production builds of the website need the API running.** Pages are pre-rendered from it.

## 11. Possible next steps

- Initialise git and make a first commit. Make sure `.data/`, `.env*`, uploads and backups stay ignored; they already are in `.gitignore`.
- Configure SMTP. Schedule `npm run db:backup` in Task Scheduler.
- Optional Bangla locale: `pages` and `news_articles` already carry a `locale` field.
- Production hosting: reverse proxy, HTTPS, `NODE_ENV=production`, `ADMIN_STATIC=1`.

## Inner-page photo headers (2026-12-09)
- `web/components/PageHero.tsx` is now async: with a photo it renders a light editorial banner (`.phero-ed`: ivory left, photo right with powder-blue soft-light tint and ivory veil; on mobile the photo sits on top and text below). Without a photo it falls back to the old dark midnight header with the thread canvas.
- Photo source: `photo` prop, else `heroes[page]` from `/api/public/site`, else `heroes.pages`. Every page passes `page="…"` (about, business_units, products, capabilities, sustainability, news, careers, contact, certifications, clients, downloads, media, investors, pages).
- Settings keys are `pagehero.<page>` (grp `pages`, type media; admin tab "Page header photos"). NOT `hero.*` — that prefix belongs to the home slider settings. `publicSettings()` now includes grp `pages`.
- Business unit detail pages use the unit's own `cover` in the header (the separate ParallaxImage under it was removed). News articles keep the generic news header photo plus their cover below.
- Stock photos: Unsplash, media 212–226, category `page-hero`, original names `unsplash-hero-*.jpg`.

## Home "Interactive showcase" (2026-12-09)
- From a Pinterest reference (ORZR "interactive showcase": products floating on a plain backdrop, "Scroll · Select · Explore"). The user's videos didn't actually play (frozen pin + end screen), so the motion is our own interpretation.
- `web/components/home/Showcase.tsx` (client): 8 pieces (6 on mobile ≤760px) at fixed SPOTS with depth; one rAF loop (runs only while on screen) does idle bob, cursor parallax by depth, scroll drift by depth; click flies a piece to the focus point and shows `.sc-info` (name, category, swatches, View piece link); Esc / click outside closes. Honors prefers-reduced-motion.
- Placed on the home page just before the "What we make" editorial section. Items are built in `app/page.tsx` from `getList('products')`: round-robin across categories, no media used twice.
- Styles: `.sc*` block at the end of `globals.css`.

## Products page clothes rail (2026-12-09)
- From the user's Pinterest screenshots (garments hanging on a rail, chosen one named below with a "Shop the collection" button).
- `web/components/Rail.tsx` (client): hangers on a full-width rod (rod is a background on `.rail-view`, so hangers slide along it). Each hanger is a damped pendulum (`--sw` angle): cursor brushing past and rail scrolling/dragging push it; click selects (lifts, name + category + "View piece" below). Mouse drag scrolls the rail; touch swipes natively. Honors reduced motion.
- `app/products/page.tsx` renders it between the PageHero and the tabs/grid when the current view has more than 2 distinct photos (max 16; on "All" it mixes categories round-robin). Styles: `.rail-*` at the end of `globals.css`.

## Page headers v2 — midnight→blue + beige, vintage photos (2026-12-09)
- User found the light headers "so white"; asked for vintage, elegant, posh photos and a midnight-blue→blue theme, then "not all blue, keep beige also".
- `.phero-ed` is now dark (`data-tone="dark"`): 118° gradient #121c33 → navy → #263f66 → #3b5c88, photo keeps warm vintage tones (light sepia, beige→navy soft-light tint), fine beige frame inside the photo, beige eyebrow/lead/crumbs/rule (`--beige #e4d5bb`). Overrides are in the "Page headers v2" block at the end of `globals.css`; the earlier light block above it is overridden, not deleted.
- New photos: media 227–240 (`unsplash-vhero-*.jpg`), assigned to `pagehero.*` in DB and in `server/src/seed.ts`. Old light ones (212–226) remain in the library.

## Photos v3 — edited editorial (2026-12-09)
- User rejected the vintage set ("too old"), asked for posh Pinterest/Vogue-style editorial, then said not to use stock photos directly but edited/changed. Then asked to use H&M's photos edited — declined (H&M's campaign images are copyrighted; editing doesn't make them usable, and it could imply a tie-in). Offered: buyer-approved assets uploaded by the user, own shoot, or keep the edited free-licence set.
- Current photos: free Unsplash editorial shots run through `server/scripts/ananta-grade.mjs` (usage: `node server/scripts/ananta-grade.mjs in.jpg out.jpg <aspect> <mirror 0|1> <focusY>`): tighter re-crop, mirrored, split-tone grade midnight #101a30 → blue #47648c → beige #f0e5d1 at 50%, grain, vignette. Stored as `ananta-edit-<settingkey>.jpg`, media 269–289, assigned to `home.hero_panel_1..4`, `home.capabilities_image`, `home.sustain_image`, new `home.cta_image` (CTA banner photo, server `/home` photo slot 'cta', `.cta-photo`), and all `pagehero.*` (seed.ts updated).
- CSS: final block "Photos are pre-graded…" in globals.css sets the img filters to none; overlays keep midnight→blue and beige accents. Earlier vintage (227–247) and raw stock (248–268) assets remain in the media library, unused.

## Photos v4 — Ananta's own campaign images (2026-12-09)
- User supplied their own AI campaign images (navy/beige editorial models, fabrics, sewing, denim, cotton, factory campus). Originals kept in `.data/brand-photos/u14–u20.webp`; cut into single panels with sharp (divider detection), right-anchored crops, lanczos upscale + light sharpen; stored as `ananta-own-<key>.jpg`, media 290–308.
- Home: the 4-panel image (u20) → `home.hero_panel_1..4` (290–293); capabilities band = sewing machine (300), sustain = denim+cotton (296), CTA = factory campus (297).
- Page headers (seed.ts updated): about 299 (two models + silk), business_units 302, products 305, capabilities 307, sustainability 308, news 295, careers 294, contact 303, certifications 298, clients 304, downloads 301, media 306, investors 297, pages 300.
- CSS: `.phero-ph img { object-position: 68% 38% }`, `.phero-tint` opacity .2 (last block of globals.css).
- Two more images the user pasted later (4-panel building/shirts/thread cones/denim, and a wide factory-floor interior) never reached disk — need the user to save them into the project to use them.

## Home "What we make" = showcase (2026-12-09)
- User asked to delete the 3 photo cards under "What we make, with quiet precision." and put the floating-products showcase there, without the "Ananta / Interactive showcase" heading.
- `Showcase` now takes `head` (replaces the Ananta mark), `children` (rendered after the stage foot) and `className`. Home renders `<Showcase className="prod-sc" head={ed-note}>` with the ed-foot (All products + Ananta palette) as children; the old `.ed-cards` section and its helpers (feature/PREF/MATERIAL/backdrop/Swatches imports) are gone. CSS block `.prod-sc` at the end of globals.css.

## About page v2 — story chapters (2026-12-09)
- Removed the garments ParallaxImage band (page.hero_media) and the plain "Since 1992" RichContent split.
- `web/lib/chapters.ts` `toChapters(html)`: each <h3> starts a titled chapter, untitled <p>s before the first h3 become their own chapters; TOPICS regexes give titles ("Where it began", "Room to grow", "Built for scale", "Made for export") + figure labels; figure = year / % / big number (workforce prefers the number), else ∞. Lede = first sentence; rest clamped >360 chars with "Read the full chapter".
- `web/components/about/Story.tsx` (client): sticky left panel (title, rolling figure, roman-numeral chapter nav with click-to-scroll via Lenis, 01/06 counter), right chapter list with progress line + dots; active chapter via IntersectionObserver. Mobile: panel collapses, figure shown inline per chapter.
- New `.about-quote` band (ScrollWords, faint ∞, "Plan a factory visit" → /contact) after the story; copy is hard-coded in app/about/page.tsx. CSS blocks at end of globals.css ("About: …").
- Body text still comes from Admin → Pages → About; editing it re-splits chapters automatically.

## Wordmark T fix (2026-12-09)
- The T in the ANANTA wordmark was 3 units taller than the A/N arches (path started at y=2). Now `M88 5h13M94.5 5v35` in web/components/Logo.tsx, web/components/Footer.tsx and admin/src/Logo.tsx (admin rebuilt). Keep all three copies in sync.

## Home hero v3 — zoom-then-change slideshow (2026-12-09)
- Inspired by ananta-bd.com (Revolution slider: Ken Burns zoom → next photo, round thumbs on the right). Uses only the user's own campaign images.
- Slides are 2400×1350 composites made by `server/scripts/ananta-hero-slides.mjs <outdir>` from `.data/brand-photos/`: portrait photo placed right (11% margin for the thumb column), left/right feathered into a blurred navy-tinted copy; wide ones are cover-cropped. Media 309–315 (replaced in place with `storeFile(..., {replaceId})`).
- Settings `home.hero_slide_1..8` (grp home, media; 8 is empty) → `/api/public/home` `photos.slides` → `PhotoHero bgSlides`. Slideshow takes precedence over the single hero photo and the 4 panels (panels remain as fallback when <2 slides).
- `web/components/home/HeroSlides.tsx`: `SlidesBg` (is-cur: clip-path curtain wipe 1.5s + beige edge line + Ken Burns 9s; is-prev: zooms out/darkens; first slide has no wipe) and `SlidesNav` (01/07 counter, round thumbs with progress ring, caption from media title minus "Ananta hero: "). One timer (max(hero.autoplay_ms, 6500)) advances photo and headline together. Thumbs hidden ≤900px.
- Animations freeze when the Browser pane is hidden — show the pane before judging transitions.

## Photos v5 — enhanced, unique, hero panels back (2026-12-09)
- User: quality looked bad; no photo may be used twice; bring back the original 4 hero panels. Added their new images u21 (tailor hands), u22 (showroom), u23 (man in tailoring showroom), u24 (model walking the sewing floor). Three more they pasted (factory-floor wide, second tailor close-up, mannequin showroom) never reached disk — ask them to save into `.data/brand-photos/`.
- Quality fixes: `Img` now adds the full-size original to srcset when it is wider than the largest variant (big screens were getting the 960px variant); media variants now WebP q88 (`server/src/routes/media.ts`). Photos re-cut from originals with `server/scripts/ananta-enhance.mjs <outdir> [keys]` (2-step lanczos upscale, CLAHE, unsharp, slight contrast; JPEG q92 4:4:4). Stored as `ananta-hq-<key>.jpg`, media 316–341.
- Assignment (each picture once; 26 slots/26 media, Media header = 2-up pair 340): hero panels 1–4 = 316–319 (u20), each changes to `home.hero_panel_N_b/_c` (321,324 | 322 | 320 | 323,325); capabilities 328 (model on sewing floor), sustain 327 (denim+cotton), CTA 326 (tailor hands); pagehero about 329, business_units 330, products 331, capabilities 332, sustainability 333, news 334, careers 335, contact 336, certifications 337, clients 338, downloads 339, media 340, pages 341, investors null (page disabled). `home.hero_slide_*` cleared (slideshow mode off, code kept).
- Hero panels: `/home` returns `panel.more[]`; PhotoHero cascades one panel every 2.6s (first after 4.2s): bottom-up clip wipe + beige edge line + 11s Ken Burns; counter "01/03" in figcaption. CSS block "Home hero panels v2" at end of globals.css.
- Gotcha: editing server/src/seed.ts restarts the API (watch mode); a page render during the restart caches fallback content — revalidate again afterwards.

## Fix: "Cannot read properties of null (reading querySelector)" (2026-12-09)
- Cause: About `Story.tsx` read `root.current` inside its scroll/rAF handler and at effect start; React clears refs before effect cleanup, and the component returns null when the About body is empty (e.g. API restarting), so the effect hit a null ref. Now captures the element once and bails out if absent. Same hardening in `home/Timeline.tsx`. Rule: in effects, capture `const el = ref.current; if (!el) return;` and use `el` in handlers.

## Home hero buttons removed (2026-12-09)
- User asked to remove "Explore our group" and the play/"Our capabilities" link from the hero. The `.ph-cta` row is gone from PhotoHero.tsx (slide `cta_label`/`cta_url` are no longer shown on the home hero).

## Light beige theme + category showcase (2026-12-09)
- User: "no white anywhere, elegant beige" then "too dark, use light beige". Last block of globals.css ("Elegant beige theme") overrides root vars: ivory #f7f1e6, paper #f0e8da, porcelain #fbf7ef, mist #f3ecdf, powder #ece2d0, --white #fbf7ef; dark-section text #efe6d6. Product photos on white use mix-blend-mode: multiply over beige (.pcard-media, .rail-cloth, .dd-img, .sc-mount, .pv-face).
- Home "What we make" showcase now = one tile per product CATEGORY (category image, href /products?category=slug, button "View range"), order SC_ORDER in web/app/page.tsx. Category images 342-349 are Unsplash photos processed by server/scripts/ananta-showcase.mjs (3:4 crop, beige multiply #faf4e9; re-runs replace in place). Sources in .data/showcase-src. Overalls/shorts keep old images. Avoid photos with readable brand labels (dropped a Madewell jeans shot).
- Collage u28 (6 editorial outfits) -> products 54-59 (denim-trucker-jacket, cotton-chore-jacket, striped-oxford-shirt, white-poplin-shirt, sherpa-collar-denim-jacket, navy-bomber-jacket), sort_order 1-6, featured. Crops c28a-f in ananta-enhance.mjs; server/scripts/ananta-collage-products.mjs creates/updates them (main 3:4 + editorial crop in gallery; re-runs replace in place). Pasted images sometimes arrive only inline: check the session images dir and ask to re-attach.

## 2FA no longer forced (2026-12-09)
- User asked to remove the "Set up 2-step sign-in" screen. `security.mfa_required_roles` set to [] (DB + seed.ts). 2FA code is still there and stays optional per user (Account page); re-enable by putting roles back in Settings > Security.

## Business units v2 (2026-12-10)
- Units = the 6 the client listed (texts from ananta.com.bd/sbus.php): agl Ananta Garments Ltd., asl Ananta Sportswear Ltd. (new, id 7; shares building + figures, figures_period on agl = "Shared with Ananta Sportswear"), ajl, abm, pwpl, ananta-overseas (Bimpex, label "US marketing office"). Leather Collections (alcl, id 4) ARCHIVED, not deleted (public pages 404, refs hidden). Script: server/scripts/ananta-units-2026-12.mjs (re-runnable); backup of old rows in .data/old-business-units.json. 23 products with agl also got asl.
- Overview HTML convention: <p> paras, then <h3>Title</h3><ul><li>..</li></ul> groups; "Label: 60,000 pcs" lists render as bars.
- web/components/UnitExplorer.tsx (client): sticky index list + navy panel (word-reveal title, count-up figures, "More about" expander, segmented groups -> chips/bars, sister-unit jump, prev/next, #slug deep link with hashSync on /business-units). Used on /business-units only (replaced the card grid). Home keeps the original GroupCarousel (user asked); its cards link to /business-units#slug, which opens that company and smooth-scrolls to the explorer (hashchange aware). Styles: "Business unit explorer" block at end of globals.css (.ux-*).

## Company pages removed (2026-12-10)
- User: delete the "Company page" button and the company pages. web/app/business-units/[slug] deleted; next.config.mjs redirects /business-units/:slug -> /business-units#:slug (308). Unit links everywhere (UnitCard, product "Made by", news, search, admin previewPath) use /business-units#slug; units dropped from API sitemap list.

## Denim & woven range from client photos (2026-12-10)
- Source photos `.data/brand-photos/p31..p40.webp` (client-supplied, navy + beige studio sets). Script `server/scripts/ananta-range-2026-12.mjs` (`preview <out.jpg>` contact sheet, `apply` from `server/` with `node --env-file=.env`). Re-runnable: media replaced in place (`ananta-range-*`, `ananta-range-cat-*`).
- 20 products, sort 1–20, names from the old ananta.com.bd catalogue (Girls Pinny, Tanem, Western Shirt, Menz Cargo Shorts, Kotshop-2 Mid, Burmuda Cargo Shorts, Skiny Jean, Franklin Trouser, Victoria Twill) plus Bootcut/Baggy/Wide-leg/Straight jeans etc. Collage products (54–59) follow at sort 21+.
- Category images (denim, unlined-jackets, trousers, formal-trousers, schoolwear, sweaters-and-knitwear, shirts, overalls, shorts) now from these photos; leather keeps its showcase photo. Category pages use the category image in the PageHero (`photo={active.media}` in `web/app/products/page.tsx`).
- Archived the 10 remaining stock (unsplash) apparel products: girls-shorts(-2,-3), ellen-shorts, korbit, menz-shorts, peron-cargo-shorts, pinny, girls-skirt, buterfly-jeans. No live content references non-leather unsplash media any more.

## Four categories, leather removed (2026-12-10)
- Script `server/scripts/ananta-categories-2026-12.mjs` (re-runnable, from `server/` with `node --env-file=.env`). Categories now: Denim pants (id 8, slug denim-pants), Woven (id 1, woven), Bootcut (id 9, bootcut, own image from p33), Overalls (id 4). Others archived (shirts, unlined-jackets, shorts, schoolwear, sweaters-and-knitwear, leather).
- Product mapping: jeans → Denim pants; bootcut-jeans also → Bootcut (only 1 product); girls-pinny + tanem → Overalls; everything else live → Woven.
- Leather: 34 leather products, the leather category, footer "Leather goods" link, the "Into leather" milestone and the Ananta Leather Collections office are archived; /ananta_leather.php redirects to /products. Wording "woven apparel & leather goods" swapped to "denim & woven apparel" in settings, slider, about meta, header nav, products page, clients, enquiry form, Header fallback and seed.ts defaults.
- Old `?category=` slugs map to the new ones via LEGACY in `web/app/products/page.tsx`. Home showcase SC_ORDER = denim-pants, woven, bootcut, overalls.
- Left on purpose: third-party mentions of leather (Bangladesh-at-a-glance export list, a news article about an award), unused labels in UnitCard/capabilities/modules.ts, and seed.ts still imports old-site leather products on a fresh empty DB.

## Denim-only decorative photos (2026-12-10)
- User rule: decorative/fashion photos must show denim/jeans only. Never replace real human photos of events, programs, news, factory/slider shots (user said so explicitly).
- `server/scripts/ananta-denim-photos-2026-12.mjs` (preview/apply) replaced 17 media IN PLACE (same ids, settings untouched): home hero panels 316,317,318,319,320,324,325; home.capabilities_image 328; page headers 329 about, 331 products, 334 news, 336 contact, 337 certifications, 338 clients, 339 downloads, 340 media, 341 pages. All cut from .data/brand-photos p31–p40. Page headers rendered 2400x1650 (the .phero-ph box is ~1.4:1, object-fit cover).
- Kept: panels 321 (sewing denim), 322 (jeans stack), 323 (cotton boll), cta 326, sustain 327, header photos for business units/capabilities/sustainability/careers (building, machine on denim, aerial, factory), sliders 118/163/164, all news/initiative/award/equipment photos.
- Products in the Woven category (chinos, collage shirts/bomber) still show their own fabrics — they are products, not decoration.
- ananta-range-2026-12.mjs CLI now runs only when called directly (safe to import `render`).
- Browser pane note: page-header photos can look blank in screenshots until the pane repaints (scroll once).

## No repeated photos (2026-12-10)
- User rule: avoid showing the same photo twice, especially on one page; decorative photos only denim/woven.
- New sources: .data/brand-photos p47 (4-panel collage: building | yarn cones | folded denim+twill | rail of woven shirts + denim jacket; panel x-bounds ~0-465, 468-940, 942-1414, 1416-1881) and p48 (woman in denim walking a sewing floor). p46 = the existing home cta image (#326), p45 was a screenshot strip; neither reused.
- Home now uses a different source in every slot: hero panels 316 p31, 324 p40, 317 p37 woman sitting, 318 p48 factory woman (user wants PEOPLE in the hero panels, rejected garment close-ups), 320 p35, 319 p36, 325 p38 (+ 321/322/323 unchanged); showcase cats denim #382 = p47 folded denim, woven #384 = p51 (user-supplied woven chinos photo, man khaki + woman navy wide-leg), bootcut p33, overalls p32; capabilities band 328 = p34 full; cta 326; sustain b16c.
- Products header 331 = p47 panels 3-4. All in `ananta-denim-photos-2026-12.mjs` (#384 included). The CATEGORIES part of ananta-range-2026-12.mjs is superseded (old slugs) — do not re-run its apply.
- Showcase (`web/components/home/Showcase.tsx`): with <= 4 items it uses SPOTS_4 (one row) / SPOTS_M4 (2x2) and `.sc-stage.compact` (height clamp(330px,42vh,430px), 118vw on phones); other cards fade to .07 while one is open. Added after the user complained about the empty second row.
- Showcase card tags show category names; the line under the cards reads only "Denim / Woven" (user marked it).
- Dec 13: user asked for 2 more photos under "What we make, with quiet precision." -> the showcase now has 4 cards: Denim cat, Woven cat, then "Denim shirt & jacket" (media 392, p32 crop) and "Woven pant" (media 393, p33 crop of khaki/navy/olive chinos). They are Settings → Home slots `home.showcase_denim_image` / `home.showcase_woven_image` (home API returns `photos.showcase_denim` / `photos.showcase_woven`; card names and summaries are EXTRA_CARDS in `web/app/page.tsx`, both link to their category). Script `server/scripts/ananta-showcase-extra-2026-12.mjs` (preview/apply, re-runnable, replaces in place).

## Denim and woven are FABRIC families (Dec 2026)
User: denim covers shirts AND pants, woven covers shirts AND pants; never file denim shirts/jackets under Woven.
- ONLY TWO categories: Denim (8, slug `denim`) and Woven (1). Bootcut (9) and Overalls (4) archived on user request; old `denim-pants`/`bootcut`/`overalls` links map to Denim (products/page.tsx LEGACY). Home showcase shows 2 cards (SPOTS_2 / SPOTS_M2, `.sc-stage.two`). Do NOT re-run ananta-categories-2026-12.mjs (would restore 4 categories). Top-menu Products -> /products lists all products (All tab).
- Every product's `product_type` is "<Fabric> <garment>" (Denim pant, Denim shirt, Denim jacket, Denim shorts, Denim dress, Denim overall, Woven pant/shirt/jacket/shorts). Product cards, the product page eyebrow and the products rail show `product_type` first.
- Script: `server/scripts/ananta-fabric-labels-2026-12.mjs` (re-runnable). New products must get a fabric+garment product_type.
- Photo p51 (`.data/brand-photos/p51.jpg`) = user's woven chinos photo (models + 3 close-ups + folded stack).
- Striped Oxford Shirt and White Poplin Shirt archived (user: "cotton shirt gula remove koro"). Don't bring plain cotton shirts back. 24 products published.

## TypeScript, step by step (2026-12-10)
- The user asked why the project is JavaScript; we agreed to move to TypeScript gradually, website first.
- `web/tsconfig.json` replaced `jsconfig.json`: `allowJs` on, `checkJs` off, `strict` on (so only .ts/.tsx files are checked), `@/*` alias kept.
- Converted so far: `web/lib/api.ts`, `lib/palette.ts`, `lib/chapters.ts`, plus `lib/types.ts` (Site, MenuItem, Media, RefItem, Entry, Product, ListResult shapes from the public API). `getList<T>()` / `getItem<T>()` / `api<T>()` are generic.
- Check with `npx tsc --noEmit -p .` in `web/`. `web/next-env.d.ts` is generated by Next and git-ignored.
- After renaming a .js file to .ts, the running `next dev` keeps the old path and every page 500s ("Failed to read source code … .js"): restart the web dev server. Its node process (start-server.js) can outlive TaskStop, so free port 35001 first.
- Step 2 (same day): every file in `web/app`, `web/components` and `web/middleware` is now .ts/.tsx; `tsc --noEmit` and `next build` pass with 0 errors. Each component has an exported props interface (e.g. `PageHeroProps`, `Crumb`, `RailItem`, `ShowcaseItem`, `HeroStat`, `NavItem`, `StageScene`).
- Shared types: `lib/types.ts` adds `PageProps<P>` (params/searchParams are promises; `searchParams` values are `string | undefined`), `Query`, and `ItemResult<T>` (getItem returns `{ item, related }`, `related.more` for news/products). `Site.heroes` is a map of page -> Media. `Product.gallery` is `Media[]`.
- `web/types/global.d.ts` lets inline styles use CSS custom properties (`style={{ '--tint': x }}`). `window.__lenis` is declared once, in `components/SmoothScroll.tsx`; do not declare it again.
- Production build check without touching the running dev server: `NEXT_DIST_DIR=.next-check npx next build` in `web/`. Next then rewrites `tsconfig.json` (adds `.next-check/types`) and `next-env.d.ts` (points at `.next-check`): restore both afterwards (`git checkout -- web/tsconfig.json`, and set the reference back to `./.next/types/routes.d.ts`).
- Step 3 (same day): the admin panel is TypeScript too. `admin/tsconfig.json` (strict, `types: ["vite/client"]`), every `admin/src` file is .ts/.tsx, `vite.config.ts` (server/src/index.ts points Vite middleware at it), `index.html` loads `/src/main.tsx`. `npm run build -w admin` now runs `tsc -p . && vite build`, so type errors stop the build; `npm run typecheck -w admin` checks only.
- Admin shared types live in `admin/src/types.ts` (Me, Meta, ModuleMeta, FieldDef, ContentRecord, ListResult with `pageSize`, MediaAsset, Reference, FieldErrors, MediaPickerModalProps). `get<T>()`/`post<T>()` etc. in `admin/src/api.ts` and `useAsync<T>()` in `ui.tsx` are generic. `useApp()` returns a non-null `AppContextValue`.
- Step 4 (same day): the server is TypeScript too, and the whole project is now TypeScript. No build step: Node 22.18+ strips types itself, so `npm run dev -w server` is `node --watch-path=src src/index.ts` (start/migrate/seed likewise use `.ts`). `server/tsconfig.json` uses `verbatimModuleSyntax` + `erasableSyntaxOnly` + `allowImportingTsExtensions`, so: relative imports end in `.ts`, type-only imports MUST be `import type` (else Node crashes at boot: "does not provide an export named"), and no enums / namespaces / constructor parameter properties. Check with `npm run typecheck -w server`.
- Server shared types: `server/src/types.ts` (Row, FieldType, FieldDef, ModuleDef, Permissions, AuthUser, SessionRow, SettingDef, and the `Express.Request` augmentation `user? / session? / mod?`). `q/one/many<T>` in `db.ts` are generic.
- One-off scripts in `server/scripts/*.mjs` now import `../src/db.ts` and `../src/routes/media.ts` (same helpers: `const { q, one, many, pool } = await import('../src/db.ts')`).
- Gotcha: stopping the server task can leave the old `node --watch` process alive (it kept trying to run the deleted index.js and wrote failures into `.data/server.log`). After TaskStop, check `node.exe` processes with `--watch-path=src` and stop leftovers.

## Products page: hanger rail only on All (2026-12-13)
- User: the swinging "dancing" hanger rail should appear ONLY on Products → All, show ALL products, on multiple lines; a chosen category (Denim / Woven) shows the normal card grid with no rail.
- `web/app/products/page.tsx`: no category -> `<Rail rows items={every product} />` (no grid); with a category -> grid only.
- `web/components/Rail.tsx` has a `rows` mode: wrapping rails, each piece is a Link to its product with "<product_type>" + name under it, brushing past still swings them; the single-row scroller mode (drag, arrows, chosen piece caption) is kept but no page uses it now.
- CSS: `.rail-sec.rows` block at the end of `web/app/globals.css` (each `.rail-item::before` draws its own stretch of bar so every line has a continuous rail). Desktop 1440 = 5 per line; phone = 2 per line.

## Home clients section: 3D fabric-card carousel (2026-12-13)
- History: the logo marquees were replaced first by a free-flowing name wall (rejected: "onek hibijibi"), then by an even grid. The user then sent a reference image ("Our Buyers": navy and beige drape backdrop, fabric close-up cards in perspective, centre card lifted with a gold border, arrows top right, 3 pill dots) and asked for that style, with the logos kept exactly right.
- Now `web/components/home/BuyerCarousel.tsx` (BuyerWall.tsx was deleted), with CSS in the `.bc*` block at the end of `web/app/globals.css`.
- Each card is a fabric photo with the buyer's REAL logo, unaltered, on a white-ringed plate. Buyers without an approved logo show their name in white bold text instead.
- Arrows, clicking a side card, swipe/drag and the arrow keys move it. It steps on its own every 3.4s while in view, pausing under the pointer or focus, and not at all with reduced motion.
- There is one pill per 8 brands, plus an "NN / 24 · name" counter and an "All clients" pill.
- Side cards turn with their OUTER edges forward (like the reference). On phone the tilt is 5deg and the side cards are smaller.
- Fabric backgrounds are 7 static files, `web/public/images/buyers/fabric-01..07.jpg` (600x800). They are cut by `server/scripts/ananta-buyer-fabrics-2026-12.mjs` (preview/apply, run from `server/`) from u18/u19/u20 fabric-only panels: navy folds, navy over beige, beige/navy drape, jeans on a rail.
- The jacket crops from u28 were dropped because they showed hands and a T-shirt.
- `/clients` still uses the old `.logo-cell` tiles.
- 2026-12-13: buyer #7 "Tema" had the LC Waikiki logo (media 88) as its logo. On the user's "tumi thik koro" it was set to Display as = text (logo_id kept, approval_note explains). If they upload a real Tema logo, set display_mode back to 'logo'; Do NOT merge or rename Tema to LC Waikiki: TEMA Tekstil (Taha Group) is historically linked to LC Waikiki, but the user wants them kept separate until Ananta verifies what the TEMA buyer account is. Ananta product records list TEMA as a buyer (e.g. TANEM).

## Clicks that "do nothing" until reload (2026-12-13)
- User: sometimes 2–3 clicks on a menu link (e.g. About) do nothing; a reload works. Cause: the webpack dev server compiled each page on its first visit (/about took 5–6.4s) and nothing showed the click had registered.
- Fixes:
  - `web` dev script now runs `next dev --turbopack -p 35001`. First visits dropped to ~1s; client navigations take 0.3–1s.
  - `web/components/NavProgress.tsx` (mounted in `app/layout.tsx`) shows a thin steel-to-gold bar at the top the moment an internal link to another page is clicked, sets a progress cursor, and finishes when the pathname or search changes. It gives up after 20s.
- Production (`next build` + `next start`) prebuilds pages, so it was never as slow as dev.
- After restarting the web dev server on Windows, a leftover `start-server.js` process can keep holding port 35001; stop it first.
- `npm run dev` (concurrently -k) kills ALL three servers if any one fails, e.g. web hitting EADDRINUSE on 35001. Then the website still runs but the API is down, so every `/uploads/...` image returns 500. Fix: start only the missing piece (`npm run dev -w server`). Orphan `node --watch-path=src src/index.ts` watchers can pile up and hold 35010 (WebSocket); stop all of them before starting a single API.

## Sustainability page naming history (2026-12-14)
- History:
  1. The user first asked to merge the old `recognitions.php` (Awards & Recognitions) into `/sustainability` under the name "Responsibility & Achievements". That added an `#achievements` awards section (commit 1aa282b).
  2. The user then found `/certifications` ("Certifications & awards") already shows certifications and awards, and said to take achievements, awards and certifications OFF this page.
- Current state:
  3. Then the user said to rename "Responsibility" back to "Sustainability" like before ("responsibility ke ager moton sustainability r banao"). Content stayed as in step 2 (no awards, no certifications marquee).
  - The page is named "Sustainability" again. The URL is `/sustainability`.
  - It shows policy cards plus the five initiative pillars only: no awards section and no certifications marquee.
  - Awards and certifications live ONLY on `/certifications` (footer "Certifications & awards", About page link). The header has no Certifications item.
  - The hero eyebrow, breadcrumb (also on `[slug]` policy pages) and meta title use "Sustainability".
- DB:
  - navigation_items 5 (header, description "People, planet, safety") and 20 (footer_resources) are labelled "Sustainability".
  - Redirect 32 `/recognitions.php` points to `/certifications`.
  - The `pagehero.sustainability` setting label was renamed.
  - `seed.ts` matches.
- The 12 awards are in `app.awards` (ids 1–12; the old page listed the Higg Index one twice).
- The home section eyebrow still says "Sustainability".
- The middleware caches redirects for 60s, so a changed redirect takes up to a minute to show.

## Full audit: old ananta.com.bd vs new site (2026-12-14)
- The user asked for a full system check: is any important info from the live site missing, is everything organised, and a complete test.
- **Old site:** 28 live pages, inventoried by a subagent. It has no sitemap, privacy, terms or about pages. Its numbers contradict each other: employees 12k/15k/16k, machines 5000/7000/7350, capacity 1.4M/2.4M/2.5M.
- **New site tests, all pass:**
  - 81 routes, 90 internal links, 494 images
  - all 42 legacy redirects (18 `.php` pages + 24 `news.php?news_id`)
  - 33 API endpoints
  - server, admin and web typecheck
  - `next build` (run with `NEXT_DIST_DIR=.next-check`; the build rewrites `web/tsconfig.json`, so revert it after with `git checkout -- web/tsconfig.json`)
- **Already migrated:** home key figures (statistics), 6 units with their figures, the 3 directors, 3 offices plus hotline, hours and map, machinery, processes (services), facilities, 39 CSR initiatives, CSR/environment/social/safety pages with the old report tables (energy/water, WCA/HIGG scores, ACCORD/Alliance/TÜV), 24 clients, 24 news articles, Bangladesh at a glance, and the careers HR postal address.
- **Fixed in this audit:**
  - Search: CMS page `careers-intro` now links to `/careers` (it used to 404).
  - `/search` now has an `<h1>` and no empty list.
  - The sitemap no longer lists `/about` twice.
  - SEO titles and meta descriptions that the seed cut mid-word are re-clipped at a word boundary with "…" (19 news rows). `seed.ts` has a `clip()` helper for this.
  - Initiatives 15, 17 moved to welfare; 20, 21, 35 moved to social. 35 was renamed "Women in management".
  - Duplicate equipment 12 and 13 archived.
  - Awards:
    - 9 (Higg), 10 (H&M lab) and 12 (SRM) archived; they are certifications and already on that list.
    - Added awards 13–17 from the news articles: Sustainability Leadership 2022, Sustainable Design & Innovation 2022, Güldenpfennig-RMG Times 2019, H&M Denim Brands 2018, and the Govt OHS Good Practice award (the article gives no year, so its date is empty).
    - Organizations filled in; sorted newest first.
  - Certifications: LEED is now "LEED v4.1 Platinum (89 points)"; added "ACCORD recognition: AJL & ABM" (9560 / 12252).
  - Milestones: added 2023 LEED Platinum.
  - Product names: Bermuda, Men's, Skinny Jeans (was Burmuda/Menz/Skiny; slugs unchanged).
  - LinkedIn URL changed to `/company/10244912/`.
- **Still open (needs the user):**
  1. Documents. The Downloads page is empty. Not migrated: the company profile PDF (2015, 9 MB) and the per-factory compliance PDFs (environment reports 2018, commitments, Higg, supplier lists, audit reports, and the policies in `*_social/policy-bak/`). Downloading needs the user's permission. Publishing supplier lists and audits is a company decision.
  2. There is no privacy policy page (the old site had none either), but `/contact` collects personal data.
  3. The company should confirm current key figures. The site shows the old site's 2014-era numbers, marked "Legacy website figure".
  4. Not migrated: the old Activities page (8 items, 2014–2017), the BGMEA election 2021 block, the USA fax number, and the 32:68 gender ratio.
  5. `/investors` is off (`modules.investor_enabled`), and there are no videos or vacancies.

## Milestones auto-glide (2026-12-14)
- User: the milestones strip ("An infinite journey" on home, "Our journey" on About) should slide by itself, and scrolling the page must just go down; the section must not hijack scroll.
- `web/components/home/Timeline.tsx` no longer uses GSAP ScrollTrigger pin/scrub. It renders the milestones twice (the second set `aria-hidden`) inside `.tl-scroll` (overflow-x auto) and a rAF loop advances `scrollLeft` at 42px/s, wrapping by one set width for an endless loop.
  - Pauses: hover, focus, touch, off-screen (IntersectionObserver), hidden tab; resumes 2.5s after a manual scroll or drag. Mouse drag scrolls it (grab cursor); reduced motion keeps it still.
  - The bottom `.tl-progress` bar shows position within one set.
  - Loops only when one set is at least as wide as the strip.
- Testing note: the Browser pane can throttle rAF to about 1 frame per second, so the glide looks slow there; judge speed by the scrollLeft change only when the pane runs at full frame rate.

## Side reveals and zigzag features (2026-12-15)
- User: "kichu jayga aro interactive and dynamic koro, 2 pashe theke image text ashe" (modern site, image and text entering from both sides).
- `Reveal` has `from="left" | "right"`: classes `rv-l` / `rv-r` slide in horizontally; with `img` it becomes `rv-wl` / `rv-wr`, a side wipe.
  - The wipe clips the photo INSIDE the frame (`.rv-img.rv-wl > *`), never the observed element: Chrome's IntersectionObserver treats a fully clipped element (`inset(0 100% 0 0)`) as not intersecting, so `.in` was never added.
- Grids with class `slide-x` (`g3`, `g4`, `fac`): outer columns slide in from their own edge, middle ones rise; breakpoints follow the grid's own column counts (1000px / 640px, `.fac` 900px).
- `components/Parallax.tsx` (client): sets `--py` on `.plx` while on screen; the photo inside is 18% taller than its frame.
- `components/SideFeature.tsx`: photo plus text side by side (`.feat`, `flip` puts the photo on the right), photo wipes in from its side with parallax, text from the other side, optional `badge` card overlapping the photo corner.
- Used on:
  - Home Capabilities: now a split `.feat-sec` with the denim photo and a "N in-house services" badge. The old full-bleed band remains only as the fallback when no capabilities photo is set.
  - Sustainability: each pillar's first initiative with a photo leads as a zigzag feature (alternating sides), the rest stay cards.
- Fix (same day, user: "lag hocche, dui side theke component thik moto ashtechena"):
  - Reveals used to fire with the element's top at 685–790px on a 768px screen, so the slide ran off screen. Side reveals and `.slide-x` children now use a bottom margin of -18%, so they start at about 75–80% of the screen height.
  - Once-only reveals stretch the IO root 100000px upward, so content that a fast or janky scroll jumped past still reveals. Before this, 4 home elements stayed invisible.
  - `components/PauseOffscreen.tsx` (mounted in the layout) adds `.is-off` to `.ph` and `.marquee` while they are off screen; CSS pauses their animations. Parallax `will-change` was removed.
  - The machine itself was the main lag: 7.3 GB of RAM with 0.5 GB free, and a second Next dev server from `D:\Ananta Website 2` on port 35003 using about 1.1 GB. That one is not ours; ask before stopping it.
- Side props were also added to:
  - Home: group head, section-head links, the sustainability band text and stats, and news (feature card from the left, the others from the right).
  - Product detail: the viewer from the left, the info from the right.
  - CMS text blocks, the careers body, and the capabilities, about and sustainability grids.
