# Migration Progress: Static-Pages-First Architecture

**Last updated:** 2026-07-16 (deployment, CSP audit, domain setup notes)  
**Project:** Rhodian Front (rfweb) + Forum (apps/forum)  

---

## 1. Architecture Overview

The codebase is migrating from server-rendered Pages Functions to a **static-first** architecture:

1. **Build time**: HTML shells are generated from templates in `src/html/` (or `apps/forum/src/html/`) by build scripts.
2. **Runtime**: Dynamic content is loaded lazily via Datastar fragment endpoints (`/api/fragments/*`), which return HTML, not JSON.
3. **Auth**: Session state is fetched lazily via fragment endpoints — the static shell has no user-specific content.
4. **Hosting**: Cloudflare Pages serves static files from the edge. Fragment endpoints are Pages Functions behind the same project.

---

## 2. Main Site (`rfweb`) — Migration Status

### 2.1 Completed

| Area | Status | Details |
|------|--------|---------|
| **Landing page** | ✅ Done | `src/pages/landing.ts` → `src/html/pages/index.html`. Swiper hero, perks grid, plans inline, field-ops panels, donate/waitlist modals. |
| **Account page** | ✅ Done | `src/pages/account.ts` → `src/html/pages/account.html`. Auth via Datastar + Better Auth, subscription management. |
| **Pricing page** | 🗑️ Removed | `/pricing` was a separate page; plans are now rendered inline on the landing page via `{{PLANS}}` partial. |
| **Layout shell** | ✅ Done | `src/html/layout.html` — shared HTML shell with Graffiti CDN, brand.css, Datastar, PostHog, shared.js. |
| **Header** | ✅ Done | `src/html/partials/header.html` — auth dialog, Google sign-in, PFP dropdown, skip-to-content link. |
| **Footer** | ✅ Done | `src/html/partials/footer.html` — copyright, nav links. |
| **Plans partial** | ✅ Done | `src/html/partials/plans.html` — monthly/annual billing toggle, 3 plans. Single source of truth for all price displays. |
| **404 page** | ✅ Done | `scripts/errorPages.ts` exports `NOT_FOUND_HTML` — fully self-contained (no CDN deps). |
| **Brand CSS** | ✅ Done | `packages/styles/src/brand.ts` — Graffiti token + overrides layer. Exported as `@repo/styles`. Contains `.card` utility, `--focus-ring` token, and shared header selectors (`.page-header, .forum-header`). |
| **Shared JS** | ✅ Done | `src/scripts/shared.js` — authClient, PostHog, Lemon Squeezy, scroll-reveal IO, header auth UI. |
| **Landing JS** | ✅ Done | `src/scripts/landing.js` — Swiper init, modal open/close, donate chips, waitlist form, donate form. |
| **Account JS** | ✅ Done | `src/scripts/account.js` — return URL persistence for OAuth redirect. |
| **Build script** | ✅ Done | `scripts/build.ts` — generates all static pages from templates, copies CSS/JS, writes 404. |
| **API routes** | ✅ Done | `functions/handlers/` — split from 650-line `[[path]].ts` into 4 handler files: `helpers.ts`, `lemon.ts`, `auth.ts`, `misc.ts`. Dispatcher in `[[path]].ts` is now 38 lines. |
| **CSP headers** | ✅ Done | `public/_headers` sets CSP, Cache-Control for .html, .css, .js, .webp. Also defined inline in `functions/handlers/helpers.ts`. |
| **Routing** | ✅ Done | `public/_routes.json` — includes `/api/*` and `/posthog.js` for Pages Function handling. |
| **Lemon Squeezy** | ✅ Done | Checkout creation, customer portal URL, webhook receiver with HMAC verification, subscription state sync. |
| **PostHog** | ✅ Done | Client-side `posthog.js` served from Pages Function, server-side event capture via REST. |
| **Cross-subdomain auth** | ✅ Done | Forum re-exports `createAuth` from `@repo/auth` — session cookie shared via `.example.com` scope. |
| **Payment provider cleanup** | ✅ Done | Removed orphaned `@polar-sh/*` (46 MB) and `@stripe/stripe-js` (2 MB) from node_modules. Removed `stripe_customer_id` column from auth schema + migration. |

### 2.2 Known Issues / Gaps

- The `shared.js` script is loaded synchronously (no `defer`) because it sets `window.authClient` at parse time. This is intentional but worth noting as a perf consideration.
- CSP is defined in two places: `public/_headers` (global) and `functions/[[path]].ts` (inline for API HTML responses) — these should stay in sync.
- The old `src/pages/` and `src/components/` directories have been removed (files renamed to `.html` extensions).

---

## 3. Forum App (`apps/forum/`) — Migration Status

### 3.1 Database Schema (100% defined in spec)

All forum tables are defined in `packages/db/src/forum.schema.ts` and `forum-only.schema.ts`:

| Table | Defined | Migration Generated | Notes |
|-------|---------|-------------------|-------|
| `categories` | ✅ | ✅ | Top-level forum groups |
| `forums` | ✅ | ✅ | Per-category forums with denormalized counters |
| `threads` | ✅ | ✅ | Globally unique slugs, pin/lock/archive flags |
| `posts` | ✅ | ✅ | Flat chronological, content_json + content_html + content_text |
| `reactions` | ✅ | ✅ | Unique per post+user+emoji |
| `bookmarks` | ✅ | ✅ | Unique per user+thread |
| `notifications` | ✅ | ✅ | In-app notifications with read flag |
| `moderation_logs` | ✅ | ✅ | Action audit trail |
| `user_roles` | ✅ | ✅ | Per-forum + global roles |
| FTS5 search tables | ✅ | ✅ | Migration `0001_fts5_search.sql` creates threads_fts, posts_fts, users_fts with triggers. **Applied to production sapling-auth D1 database (2026-07-15).** |

**Migration file:** `apps/forum/migrations/0000_majestic_spirit.sql` — runs against the shared `sapling-auth` D1 DB.

### 3.2 Static Pages (all templates done, build script done)

| Page | Route | Template | Build Output | Status |
|------|-------|----------|-------------|--------|
| Landing / Index | `/` | `src/html/pages/index.html` | `public/index.html` | ✅ Done |
| All Forums | `/forums` | `src/html/pages/forums.html` | `public/forums.html` | ✅ Done |
| Single Forum | `/f/:slug` | `src/html/pages/forum.html` | `public/f/index.html` | ✅ Done |
| Thread | `/t/:slug` | `src/html/pages/thread.html` | `public/t/index.html` | ✅ Done |
| Search | `/search` | `src/html/pages/search.html` | `public/search.html` | ✅ Done |
| Account | `/account` | `src/html/pages/account.html` | `public/account.html` | ✅ Done |
| 404 | `/*` | `src/html/pages/404.html` | `public/404.html` | ✅ Done |

**Build script:** `apps/forum/scripts/build.ts` — generates all static pages from templates with header/footer/layout injection.

### 3.3 Fragment Endpoints (GET → HTML fragments)

| Endpoint | Status | Notes |
|----------|--------|-------|
| `GET /api/fragments/header` | ✅ Done | Renders header with current user state or sign-in link |
| `GET /api/fragments/categories` | ✅ Done | Groups forums by category |
| `GET /api/fragments/forums` | ✅ Done | Flat forum list |
| `GET /api/fragments/threads?forum=&page=` | ✅ Done | Thread list with pagination, author info |
| `GET /api/fragments/posts?thread=&page=` | ✅ Done | Post list with author, timestamps, contentHTML |
| `GET /api/fragments/user` | ✅ Done | Current user session state with signals |
| `GET /api/fragments/reactions?post=` | ✅ Done | Returns reaction bar with emoji counts, highlights user's own reactions. POST toggle endpoint works via Datastar SSE. |
| `GET /api/fragments/notifications` | ✅ Done | Notification list with actor name, relative time, read/unread state. Requires auth. |
| `GET /api/fragments/thread-meta?thread=` | ✅ Done | Returns Datastar signals with thread UUID, title, lock/pin/archive state, plus isOwner/isMod flags. Used by thread page for conditional UI. |
| `GET /api/search?q=` | ✅ Done | FTS5 full-text search with bm25 ranking, prefix matching, LIKE fallback. Returns grouped results with excerpts. |

### 3.4 Command Endpoints (POST → Datastar patch or redirect)

| Endpoint | Status | Notes |
|----------|--------|-------|
| `POST /api/thread` | ✅ Done | Create thread with Turnstile + auth guard |
| `POST /api/contact` | ✅ Done | Contact form, stores to KV |
| `POST /api/forum` | ✅ Done | Admin: create forum. Validates slug, requires administrator role. |
| `POST /api/forum/:id/edit` | ✅ Done | Mod+: edit forum title/description. |
| `POST /api/thread/:id/reply` | ✅ Done | Member+: reply to thread. Checks lock/archive state. Notifies thread author. |
| `POST /api/thread/:id/edit` | ✅ Done | Owner/Mod: edit thread title. Permission-checked. |
| `POST /api/thread/:id/lock` | ✅ Done | Mod: lock/unlock thread. Logs moderation action. Supports toggle via `locked` body field. |
| `POST /api/thread/:id/pin` | ✅ Done | Mod: pin/unpin thread. Logs moderation action. Supports toggle via `pinned` body field. |
| `POST /api/thread/:id/move` | ✅ Done | Mod: move thread to another forum. Updates denormalized forum counters. Logs with metadata. |
| `POST /api/thread/:id/delete` | ✅ Done | Owner/Mod: archive thread (soft delete via `isArchived`). Logs if moderator. |
| `POST /api/post/:id/edit` | ✅ Done | Owner/Mod: edit post content. Increments revision, sets `editedAt`. |
| `POST /api/post/:id/delete` | ✅ Done | Owner/Mod: soft delete post (`isDeleted` + `deletedAt`). Logs if moderator. |
| `POST /api/post/:id/react` | ✅ Done | Member+: toggle emoji reaction. Returns Datastar SSE patch to update reaction bar in-place. |
| `POST /api/bookmark` | ✅ Done | Member+: toggle bookmark on a thread. Returns `{ bookmarked: boolean }`. |
| `POST /api/notification/:id/read` | ✅ Done | Auth: mark notification as read. Scoped to user's own notifications. |
| `POST /api/settings` | ✅ Done | Auth: update user name and optional image. |
| `POST /api/search` | ❌ Not implemented | Public: execute search (GET /api/search already serves this purpose) |

### 3.5 SSE Endpoints (real-time streams)

| Endpoint | Status | Notes |
|----------|--------|-------|
| `GET /api/sse/notifications` | ✅ Done | Polls unread count every 5s, pushes datastar-patch-signals with `{ unreadCount: N }`. Requires auth. Singleton-guarded EventSource in header. |
| `GET /api/sse/thread/:id` | ✅ Done | Polls thread state + posts every 5s, pushes datastar-patch-signals for lock/pin/archive/title changes and datastar-patch-elements (mode append) for new posts. Accepts UUID or slug. |

### 3.6 Middleware

| Feature | Status | Notes |
|---------|--------|-------|
| Rate limiting | ✅ Done | KV-backed fixed window (100 read / 10 write per 60s) |
| CSRF protection | ✅ Done | Origin/Referer check for mutating methods |
| CSP headers | ✅ Done | Forum-specific CSP with Datastar + Turnstile + Graffiti |
| Security headers | ✅ Done | X-Content-Type-Options, X-Frame-Options, Referrer-Policy, Permissions-Policy, HSTS |

### 3.7 Database Layer

| Feature | Status | Notes |
|---------|--------|-------|
| Drizzle client setup | ✅ Done | `src/lib/db/` — split from 877-line `db.ts` into 9 query modules + barrel re-export |
| Forum queries | ✅ Done | `db/forums.ts` — forum CRUD |
| Thread creation | ✅ Done | `db/threads.ts` — `createThreadWithUniqueSlug` with retry logic |
| Post queries | ✅ Done | `db/posts.ts` — paginated post queries |
| Reactions | ✅ Done | `db/reactions.ts` — grouped counts + toggle |
| Notifications | ✅ Done | `db/notifications.ts` — list, unread count, create, mark read |
| FTS5 search | ✅ Done | `db/search.ts` — FTS5 + LIKE fallback + bm25 ranking + prefix matching |
| Roles | ✅ Done | `db/roles.ts` — `ROLE_LEVELS`, `roleLevel`, `getUserRole` |
| Misc (bookmarks, settings, moderation, user) | ✅ Done | `db/misc.ts` — `toggleBookmark`, `updateUserSettings`, `insertModerationLog`, `getUserById` |
| Seed data | ✅ Done | `scripts/seed.sql` with sample categories and forum |

### 3.8 Shared Packages

| Package | Status | Details |
|---------|--------|---------|
| `@repo/auth` | ✅ Done | `createAuth` factory, Turnstile verify/export, Better Auth config with D1 adapter |
| `@repo/db` | ✅ Done | All schemas (`auth.schema.ts`, `forum.schema.ts`, `forum-only.schema.ts`) |
| `@repo/styles` | ✅ Done | Brand CSS tokens as TypeScript export |

### 3.9 Auth Integration

| Feature | Status | Notes |
|---------|--------|-------|
| Cross-subdomain session | ✅ Done | `apps/forum/src/auth/index.ts` re-exports `@repo/auth` |
| User fragment endpoint | ✅ Done | `GET /api/fragments/user` |
| Turnstile on create thread | ✅ Done | In `handleCreateThread` |
| Turnstile on sign-up/sign-in | ✅ Done | Via shared auth hooks |
| Auth guard on create thread | ✅ Done | Returns 401 if not authenticated |

---

### 3.10 Functions Refactoring

| Feature | Status | Notes |
|---------|--------|-------|
| Dispatcher | ✅ Done | `functions/[[path]].ts` — 227-line slim route dispatcher |
| Fragment handlers | ✅ Done | `handlers/fragments.ts` — all 10 GET fragment endpoints (566 lines) |
| Thread command handlers | ✅ Done | `handlers/threads.ts` — 7 thread command endpoints (336 lines) |
| Post command handlers | ✅ Done | `handlers/posts.ts` — 3 post command endpoints (142 lines) |
| SSE endpoint handlers | ✅ Done | `handlers/sse.ts` — SSE helpers + 2 endpoints (161 lines) |
| Misc command handlers | ✅ Done | `handlers/misc.ts` — 6 misc endpoints (176 lines) |
| Shared utilities | ✅ Done | `handlers/helpers.ts` — jsonResponse, getSession, hasPermission, renderReactionBar, etc. (106 lines) |

---

## 4. Codebase Cleanup & Refactoring

### 4.1 File Splits

| Original File | Lines | Split Into | Total Lines |
|---------------|-------|-----------|-------------|
| `apps/forum/functions/[[path]].ts` | 1,771 | 7 files (dispatcher + 6 handlers) | 1,714 |
| `apps/forum/src/lib/db.ts` | 877 | 10 files (barrel + 9 modules) | 668 |
| `functions/[[path]].ts` | 650 | 5 files (dispatcher + 4 handlers) | 524 |

**Total reduction:** 3,298 lines → 2,906 lines across 22 files (12% reduction through deduplication of internal helpers).

### 4.2 Package Cleanup

| Action | Impact |
|--------|--------|
| Deleted orphaned `@polar-sh/*` from node_modules | Reclaimed ~46 MB |
| Deleted orphaned `@stripe/stripe-js` from node_modules | Reclaimed ~2 MB |
| Removed `stripe_customer_id` column from auth schema + migration | Dead column in `packages/db/src/auth.schema.ts`, `migrations/0000_organic_mordo.sql`, `migrations/meta/0000_snapshot.json` |

### 4.3 Bug Fixes

| Issue | File | Fix |
|-------|------|-----|
| TS2339: `toJSON` does not exist on `RootNode` | `apps/forum/src/scripts/editor.ts` | Changed `$getRoot().toJSON()` → `$getRoot().exportJSON()` (Lexical 0.47 API) |
| Missing schema tables in drizzle config | `apps/forum/src/lib/db/client.ts` | Added `reactions`, `notifications`, `bookmarks`, `moderationLogs`, `userRoles` to drizzle schema object (only relations were registered) |

### 4.4 CSS Audit & Promotion

Promoted common forum CSS patterns from `apps/forum/src/styles/forum.ts` into `packages/styles/src/brand.ts`:

| Pattern | Removed from forum.ts | Added to brand.ts | Net change |
|---------|----------------------|-------------------|------------|
| **`.forum-header`** (merged with `.page-header` as shared selectors) | −33 lines | +5 comma-selector additions | −28 lines |
| **`--focus-ring`** CSS variable | −2 raw values → `var(--focus-ring)` | +1 variable definition | −1 line |
| **`.card`** utility class | −4 lines × 5 components (comments) | +7 lines definition | −13 lines |
| **Total CSS reduction** | **−55 lines** | **+13 lines** | **−42 net** |

**Files updated to use shared patterns:**
| File | Change |
|------|--------|
| `packages/styles/src/brand.ts` | Added `.card` utility, `--focus-ring` token, merged `.forum-header` selectors |
| `apps/forum/src/styles/forum.ts` | Removed `.forum-header` block, simplified card-like components, used `var(--focus-ring)` |
| `apps/forum/functions/handlers/fragments.ts` | Added `class="card"` to forum-card, post-card, notification-card |
| `apps/forum/functions/handlers/sse.ts` | Added `class="card"` to post-card |
| `apps/forum/src/html/pages/thread.html` | Added `class="card"` to reply-form |

---

## 5. Deployment Configuration

| Project | Config | Status | URL |
|---------|--------|--------|-----|
| Main site | `wrangler.jsonc` (root) | ✅ Deployed | `https://3b25242a.rkv.pages.dev/` (production: `rkv.pages.dev`) |
| Forum | `apps/forum/wrangler.jsonc` | ✅ Deployed | `https://rfweb-forum.pages.dev/` |
| Forum project | `rfweb-forum` | ✅ Created via `wrangler pages project create` | — |
| Forum domain | `forum.example.com` | ❌ **No domain owned yet** — needs registration (see §5.1) | — |

### 5.1 Custom Domain Setup (Blocked)

Setting up a custom domain (e.g., `forum.rhodesianfront.com`) requires owning a domain first.

**When you have a domain, run:**
```bash
bunx wrangler pages domain add rfweb-forum --domain forum.yourdomain.com
```

**Then update these files:**
| File | Field | New value |
|------|-------|-----------|
| `apps/forum/wrangler.jsonc` | `SUCCESS_REDIRECT_URL` | `https://forum.yourdomain.com/account` |

**Registration options:**
- **Cloudflare Registrar** — at-cost pricing (~$9-12/yr), easiest integration
- **Any other registrar** — must change nameservers to Cloudflare for Pages to serve the domain

### 5.2 Deployment History

| Date | Site | Action | URL |
|------|------|--------|-----|
| 2026-07-16 | Main site (`rkv`) | Initial `wrangler pages deploy` | `https://3b25242a.rkv.pages.dev/` |
| 2026-07-16 | Forum (`rfweb-forum`) | Project created + initial deploy | `https://1bb2c4e7.rfweb-forum.pages.dev/` |
| 2026-07-16 | Forum | Turnstile sitekey fix + redeploy | `https://rfweb-forum.pages.dev/` (production) |
| 2026-07-16 | Forum | `SUCCESS_REDIRECT_URL` update + redeploy | Same deployment (config-only) |

### 5.3 Deployment Checklist

| Step | Status | Notes |
|------|--------|-------|
| Build produces valid static HTML | ✅ Verified | Curl + browser inspection confirm DOCTYPE, title, CSS links, header nav |
| Pages Function routes work | ✅ Verified | `/api/fragments/*`, `/api/thread`, `/api/contact` respond correctly |
| SSL cert provisions | ✅ Verified | Initial `ERR_SSL_VERSION_OR_CIPHER_MISMATCH` resolved after ~30s on first deploy |
| Turnstile sitekey injection | ✅ Fixed | Build regex was `TURNSTILE_SITEKEY` (no braces) → fixed to `\{\{TURNSTILE_SITEKEY\}\}` |
| `SUCCESS_REDIRECT_URL` | ✅ Updated | `forum.example.com` → `rfweb-forum.pages.dev` |
| Seed data populated | ✅ Done | 4 categories, 10 forums, 14 threads, 17 posts |
| FTS5 migration applied | ✅ Done | `0001_fts5_search.sql` — threads_fts, posts_fts, users_fts with triggers |
| CSP violation reporting | ✅ Done | `report-uri /api/csp-report` → forwarded to PostHog server-side |
| SSL/cipher compatibility | ✅ Verified | Works with modern TLS (curl, Chrome) |
| Custom domain | ❌ Blocked | No domain registered yet

---

## 6. Migration Checklist

### Main Site (`rfweb`)
- [x] Convert landing page from server-rendered to static HTML
- [x] Convert account page from server-rendered to static HTML with Datastar auth
- [x] Remove standalone pricing page (plans inline on landing)
- [x] Extract shared layout, header, footer, plans into templates
- [x] Build script generates all static pages
- [x] 404 page as static HTML
- [x] Auth state lazy-loaded via Datastar fragments
- [x] Lemon Squeezy checkout + webhook handling
- [x] PostHog analytics (client-side + server-side)
- [x] CSP and security headers via `_headers` + inline
- [x] CSP audit — removed unused connect-src origins, added report-uri, added Turnstile frame-src, formatted for readability

### Forum App (`apps/forum/`)
- [x] Define database schema (all 9 tables + relations)
- [x] Generate initial migration
- [x] **FTS5 search tables migration** (threads_fts, posts_fts, users_fts with triggers in `0001_fts5_search.sql`)
- [x] Create static page templates for all routes
- [x] Write build script
- [x] Implement all fragment endpoints (categories, forums, threads, posts, header, user, reactions, notifications, search, thread-meta)
- [x] Implement all command endpoints (create thread, reply, edit, delete, lock, pin, move, react, bookmark, notification read, settings, forum create/edit, contact, moderation)
- [x] **Implement SSE endpoints**: notifications stream, thread updates
- [x] **Implement Lexical editor integration** (editor.ts auto-inits on DOMContentLoaded, toolbar with bold/italic/strikethrough/code, extracts HTML/JSON for form submission)
- [ ] **Implement UploadThing** for file uploads
- [x] **Implement FTS5 search** (virtual tables + triggers + FTS5-first queries with LIKE fallback + prefix matching + bm25 ranking)
- [x] Implement middleware (rate limiting, CSRF, CSP, security headers)
- [x] Write DB queries (all 9 query modules — forums, threads, posts, reactions, notifications, search, roles, misc, bookmarks)
- [x] **Deploy forum project** to Cloudflare Pages (project `rfweb-forum`, live at `https://rfweb-forum.pages.dev/`)
- [x] **Seed production database** — 4 categories, 10 forums, 14 threads, 17 posts
- [x] **Fix Turnstile sitekey injection** — build regex was missing `{{ }}` braces, producing malformed sitekey in HTML
- [x] **Fix SUCCESS_REDIRECT_URL** — changed from `forum.example.com` placeholder to actual `rfweb-forum.pages.dev`
- [ ] **Configure DNS** for forum subdomain (blocked — no domain registered)

### Shared Packages
- [x] Extract `@repo/auth` — `createAuth` factory, Turnstile helpers
- [x] Extract `@repo/db` — all schemas (auth + forum)
- [x] Extract `@repo/styles` — brand CSS tokens
- [x] Extract `@repo/build` — shared build utilities (readTemplate, renderFooter, renderPage, cleanGeneratedFiles, constants)

### Documentation
- [x] Write `docs/migration-progress.md`
- [x] Write `docs/architectural-audit.md`
- [x] Write `docs/better-auth-audit.md`
- [x] Write `docs/csp-audit.md`
- [x] Write `docs/forum-spec.md`

---

## 7. Key Architecture Decisions

1. **No JSON APIs for UI** — All dynamic content is HTML fragments, delivered via Datastar SSE or fetch.
2. **Static shells are cached at edge** — Only fragment endpoints hit the Worker runtime.
3. **Shared D1 database** — Auth + forum tables in the same D1 DB so native SQLite JOINs work.
4. **Cross-subdomain auth** — Better Auth session cookie scoped to `.example.com`.
5. **Flat thread replies** — No nesting, `reply_to_id` column for quoting.
6. **Globally unique thread slugs** — `/t/:slug` URLs that survive forum moves.
7. **In-app notifications only (v1)** — No email notifications yet, SSE stream instead.
8. **Custom brand tokens via Graffiti CSS layers** — `@layer tokens, overrides` pattern with Oklch color space.

---

## 8. Open Questions

- Should the forum be deployed on the same domain (e.g., `rfweb.com/forum`) or a subdomain (`forum.rfweb.com`)? The spec says `forum.example.com` subdomain.
- FTS5 search: should we use a standalone search worker or keep it in the same Pages Functions project?
- Lexical editor: load only on create/edit pages via dynamic import, or always include?
- Notifications: should they poll on an interval or use SSE long-lived connections?
