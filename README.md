# Ananta Companies: website, admin panel and database

| Part | Port | Folder | Tech |
|---|---|---|---|
| Public website | **35001** | `web/` | Next.js 15 (App Router), React Three Fiber, GSAP, Lenis |
| Admin panel + API | **3500** | `admin/` (UI), `server/` (API) | React 19 + Vite, Express 5 |
| Database | **35002** | `.data/pg` | PostgreSQL 18 (its own cluster, separate from any system PostgreSQL) |

The admin panel and the API share port 3500. The browser only ever talks to the website on 35001; it proxies `/uploads/public/*` and `/api/public/*` to 3500.

## Everyday commands

```powershell
npm run dev            # database + admin/API + website together (Ctrl+C stops all three)
npm run db:start       # database only
npm run db:stop
npm run dev:admin      # API + admin panel on http://localhost:3500
npm run dev:web        # website on http://localhost:35001
npm run db:backup      # database dump + uploaded files → backups/<timestamp>/
```

Production:

```powershell
npm run build          # builds admin/dist and the Next.js website
$env:NODE_ENV='production'; npm start
```

Run the API before `npm run build`. The website pre-renders pages from it, then refreshes them whenever content is published.

## First sign-in to the admin panel

1. Open http://localhost:3500.
2. The first super-admin's email and temporary password are in `.data/admin-credentials.txt`. That file is git-ignored. Delete it after first use.
3. You must change the temporary password first. The rule is 12+ characters with upper and lower case letters, a number and a symbol.
4. Super admins and admins must then enrol an authenticator app (TOTP). These are the roles listed in *Settings → Security → MFA required roles*.
5. Create a personal account for each person. Shared accounts are not allowed. Then sign in with your own account.

Account protections:
- After 5 failed attempts the account locks for 15 minutes.
- Sessions end after 30 minutes idle, or 8 hours in total.

## Roles

| Role | Can do |
|---|---|
| Super admin | Everything, including users, roles, security settings and the audit log |
| Admin | All content, users (except super admins) and settings |
| Publisher | Edit and publish content |
| Editor | Create and edit drafts, then submit them for review |
| Investor officer | Investor content only (a restricted module) |
| Enquiry officer | Enquiries: assign, reply and export |
| Viewer | Read-only |

You can edit permissions per module and action in **Roles**. The actions are view, create, edit, publish, delete, export and approve. The server enforces every permission, not only the UI.

## Content workflow

- Every item moves through these statuses: **Draft → Pending review → Published → Unpublished / Archived**.
- Statistics, buyers and investor content need approval. Editing a published item sends it back to *Pending*.
- **Preview** opens a 20-minute link that shows the unpublished version on the website.
- When content is published, the website refreshes within a second. The API calls `POST /api/revalidate` on the website, using the shared `REVALIDATE_SECRET`.
- Hero slides can have start and end times. If no slide is live, the website shows the fallback hero from *Settings → Hero*.
- Media cannot be deleted while it is in use. The library shows where each file is used.
- Every change is written to the **Audit log**. The application's database role cannot alter or delete audit entries.

## Enquiries

- Forms on the website (`/contact`, `/careers`, `/investors`) save to the database **first**. Email is sent afterwards.
- If SMTP is not configured, emails wait in the `email_outbox` table. You can see them in *Settings → Email outbox*.
- To send email, fill in `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` and `SMTP_FROM` in `server/.env` and restart.
- Spam protection:
  - a hidden honeypot field
  - a minimum fill time
  - 6 submissions per 10 minutes per network
- CVs are stored privately and are only downloadable from the admin panel.

## Website features

- **Look:** ivory and warm-stone surfaces (no pure white), Newsreader serif headings, Antonio for figures and labels.
- **Hero:** four editorial photo panels from *Settings → Home → Hero photo panel 1–4*. They shift in 3D depth with the cursor and turn from grayscale to colour on hover. If only *Hero background photo* is set, the hero is a single photo instead: The photo bulges toward the cursor in 3D, and its layers drift at different depths. The headlines rotate through the published hero slides, and a stats row runs along the bottom.
- Home-page photo slots are in *Settings → Home*:
  - **Hero background photo**
  - **Capabilities banner photo**: when empty, a 3D woven fabric that ripples under the cursor
  - **Sustainability banner photo**: when empty, the dotted 3D globe with trade arcs from Dhaka
- Home sections:
  - a draggable business-unit carousel
  - "studio" product cards that tilt in 3D
  - a 7-step production journey that expands on hover
  - facility icon cards
- Custom cursor, magnetic buttons, smooth scrolling, scroll-revealed text, and a pinned horizontal milestone timeline.
- `prefers-reduced-motion` is respected. Animations stop, autoplay is off and the 3D scenes render a still frame. Canvases pause while off screen.
- Legacy URLs from the old site redirect automatically (for example `news.php?news_id=…`). You can edit them in *Redirects*.
- Search engines are blocked until *Settings → SEO → Allow indexing* is switched on.

## Backup and restore

`npm run db:backup` writes `backups/<timestamp>/` containing:
- `ananta.dump`: the database, in pg_dump custom format
- `uploads/`: all uploaded files, public and private
- `manifest.json`

It keeps the newest 14 backups. Change the number with `BACKUP_KEEP`, and the location with `BACKUP_DIR`. Schedule it daily with Windows Task Scheduler, and copy `backups/` off the machine.

To restore, stop the API first, then run:

```powershell
$env:PGPASSWORD = '<owner password from server/.env>'
& 'C:\Program Files\PostgreSQL\18\bin\pg_restore.exe' -h localhost -p 35002 -U ananta_owner -d ananta --clean --if-exists --no-owner 'backups\<timestamp>\ananta.dump'
Copy-Item -Recurse -Force 'backups\<timestamp>\uploads\*' 'server\uploads\'
npm run db:migrate   # re-applies grants for the application role
```

## Configuration files (git-ignored, never commit them)

- `server/.env`:
  - `DATABASE_URL`: the DML-only `ananta_app` role
  - `MIGRATE_DATABASE_URL`: the schema owner `ananta_owner`
  - `JWT_SECRET`
  - `REVALIDATE_SECRET`
  - `WEBSITE_URL`, `ADMIN_URL`
  - `SMTP_*`
- `web/.env.local`: `API_URL`, `NEXT_PUBLIC_SITE_URL`, and `REVALIDATE_SECRET` (must match the server's)
- `.data/secrets.env`: the PostgreSQL passwords used when the cluster was created

## Content migration status

Migrated from the legacy site:
- business units, offices, products and categories
- services, facilities and machinery
- certifications, awards and news (with legacy redirects)
- CSR initiatives, milestones, people and pages
- 164 images

Items that still need confirmation from Ananta:

1. **Statistics** carry the period "Legacy website figure" and a review date. Verify them and set the real reporting period.
2. **Buyers** (24) were approved and published on 2026-12-08 on instruction from Ananta: 18 with logos, 6 as text. Confirm the list is current. "Tema" keeps its name with the LC Waikiki logo, as on the old site (confirmed).
3. **Legal pages** (privacy, cookies, terms) are drafts awaiting legal review.
4. **Downloads and videos**: the legacy site's 53 PDFs and 1 video still need uploading in *Downloads / Videos*.
5. **Service descriptions** are new summaries. They need review.
6. **News dates**: the old site showed no dates, so *Date shown on website* is blank until set.
7. **Investor section** is disabled (*Settings → Modules*) until content is approved.
8. Only AGL has a cover photo. Add covers for the other business units in the admin panel.
9. **Home-page photography:** the legacy library has no campaign-quality photos. For the posh look, upload professional or AI-generated images in the media library, then set them:
   - the three photo slots in *Settings → Home*
   - images on the product categories
   - images on the services that make up the production journey
   - business-unit covers
