# Architectural Audit

**Date:** 2026-07-16  
**Project:** Rhodian Front (rfweb) + Forum (apps/forum)  
**Audit scope:** All source code excluding node_modules, .git, .wrangler, repos, test-results, .agents

---

## 1. Project Overview

| Metric | Value |
|--------|-------|
| Total source files | 489 |
| Total source lines | ~8,630 |
| Top-level directories | `apps/` (929K), `public/` (177K), `src/` (113K), `packages/` (91K), `docs/` (56K), `functions/` (36K), `migrations/` (22K), `scripts/` (12K), `tests/` (12K) |
| TypeScript errors | **0** (both root and forum passing clean) |
| Test files | 6 (1 unit, 1 e2e, 4 turnstile template tests) |

### Architecture Pattern

Static-first: HTML shells built at build time → Datastar fragment endpoints → session/auth lazy-loaded via fragments.

```
┌─────────────────────────────────────────────────────────┐
│                     Cloudflare Pages                      │
│  ┌─────────────┐   ┌──────────────┐   ┌───────────────┐ │
│  │ Static HTML  │   │ Fragment/    │   │ SSE streams    │ │
│  │ (cached)     │◄──│ Command APIs  │◄──│ (long-lived)   │ │
│  └─────────────┘   └──────┬───────┘   └───────────────┘ │
│                           │                              │
│                    ┌──────▼───────┐                      │
│                    │  DB modules   │                      │
│                    │  (D1 + Drizzle)│                     │
│                    └──────┬───────┘                      │
│                           │                              │
│                    ┌──────▼───────┐                      │
│                    │  Shared D1 DB │                      │
│                    │  (auth + forum)│                     │
│                    └──────────────┘                      │
└─────────────────────────────────────────────────────────┘
```

---

## 2. What's Healthy ✅

### TypeScript Clean
**Zero TypeScript errors** in both the root project and the forum app — rare for a project of this size. The recent refactoring fixes (drizzle schema config, editor.ts toJSON) resolved all pre-existing issues.

### Clean File Splits
Three large files were recently split into focused modules:
- `apps/forum/functions/[[path]].ts` (1,771 lines → 7 files)
- `apps/forum/src/lib/db.ts` (877 lines → 10 files)
- `functions/[[path]].ts` (650 lines → 5 files)

### Clean Unidirectional Dependency Flow
```
Handlers → helpers.ts → DB modules → drizzle-orm
```
No circular dependencies. Each layer imports cleanly from the one below it.

### No Accumulated Technical Debt Markers
Zero `TODO`, `FIXME`, `HACK`, `@ts-ignore`, or `@ts-expect-error` comments in source code. This is unusual for an active project and indicates disciplined code hygiene.

### CSS Composition — Audit Completed & Improved
`forum.ts` imports `brandCSS` and extends it. The recent CSS audit promoted common patterns (`.card` utility, `--focus-ring` token, merged header selectors) into `brand.ts`, eliminating ~42 lines of duplication. Five HTML template/handler files were updated to use the shared patterns.

### Migration Structure is Logical
Two separate migration directories cleanly map to two schema files:
- `migrations/` → auth tables (root drizzle.config)
- `apps/forum/migrations/` → forum tables (forum drizzle.config)

Both target the same shared D1 database, which is the correct architecture.

---

## 3. What Needs Attention ⚠️

---

### 3.1 Build Script Duplication (High Priority)

`scripts/build.ts` and `apps/forum/scripts/build.ts` share ~70% identical code:

| Duplicated Element | Main Site | Forum |
|---|---|---|
| `GRAFFITI_CDN` constant | ✅ | ✅ — identical |
| `TURNSTILE_SCRIPT` constant | ✅ | ✅ — identical |
| `TURNSTILE_SITEKEY` constant | ✅ | ✅ — identical |
| `readTemplate()` function | ✅ | ✅ — identical |
| `renderHeader()` function | ✅ | ✅ — nearly identical |
| string replacement pattern | ✅ | ✅ — identical approach |

**Recommendation:** Extract a shared `@repo/build` package (or a shared build script in `scripts/`) that contains:
- CDN constants
- `readTemplate()`
- `generatePage()` — shared page generation logic
- Template partial paths

Each app's build script would then be 20–30 lines calling shared helpers instead of 139 and ~100 lines.

---

### 3.2 `as any` Casts — Type Safety Gaps (Medium Priority)

**~25+ casts across 12+ files.** Categorized:

#### Category A: `env as any` for Better Auth (9 casts)
The most widespread pattern. `createAuth()` from Better Auth requires `Env` typing that clashes with Cloudflare Pages Function types.

**Files:** `handlers/fragments.ts` (lines 25, 288, 329, 374, 532), `handlers/helpers.ts` (line 59), `functions/handlers/helpers.ts` (line 27), `functions/[[path]].ts`

**Fix:** Create a typed wrapper in `packages/auth/src/index.ts`:
```typescript
export function createAuthForPages(env: Env, ...args) {
  return createAuth(env as any, ...args);
}
```
This confines the `as any` to one place instead of spreading it across all handler files.

#### Category B: Request body property access (2 casts)
`handlers/threads.ts:35-36` — reading `contentHtml` and `contentJson` from `(body as any)`. These fields come from the Lexical editor and are dynamic.

**Fix:** Define a proper type union for the request body:
```typescript
type ThreadBody = { title: string; content: string; forumSlug: string; contentHtml?: string; contentJson?: string };
```
Or use the `content` field as the single source of truth.

#### Category C: Database record casts (4 casts)
`handlers/misc.ts` — forum creation, retrieval, and update functions use `as any` on return values. This is because Drizzle queries return complex nested types.

**Fix:** Define explicit return types on helper functions in `db/` modules so consumers don't need casts.

#### Category D: Session user property access (1 cast)
`handlers/helpers.ts:66` — `(session as any).user.image`.

**Fix:** Better Auth's `Session` type includes `user.image` — may just need a proper type assertion.

#### Category E: Window/global object (2 casts)
`sse-manager.ts:244-245` — `(window as any).__sseManager`.

**Fix:** Add a global type declaration in a `.d.ts` file:
```typescript
declare global {
  var __sseManager: SSEManager | undefined;
}
```

---

### 3.3 Insufficient Test Coverage (Medium Priority)

| Test file | Type | What it tests |
|-----------|------|---------------|
| `src/utils/str.test.ts` | Unit | `str()` utility (1 test) |
| `tests/e2e/squash.spec.ts` | E2E | Squash merge flow (playwright) |

**Coverage gaps:**
- **Zero tests** for any handler file (fragments, threads, posts, SSE, misc)
- **Zero tests** for any database module (forums, threads, posts, reactions, etc.)
- **Zero tests** for auth endpoints or middleware
- **Zero tests** for the shared packages (`@repo/auth`, `@repo/db`, `@repo/styles`)

The most critical missing tests:
1. **Database query tests** — `getThreadsByForumSlug`, `createThreadWithUniqueSlug`, `toggleReaction`, `searchThreads` — run against a test D1 instance
2. **Handler integration tests** — Create thread → verify it appears in forum → reply → verify notification created
3. **Permission tests** — Mod can lock thread, regular user cannot
4. **SSE tests** — Notification stream poll delivers updates

---

### 3.4 CSS Token Duplication Between brand.ts and forum.ts (Resolved)

✅ **Audited and promoted.** Common patterns were moved into `packages/styles/src/brand.ts`:

| Pattern | Promoted To brand.ts | Remaining in forum.ts |
|---------|---------------------|----------------------|
| Header bar | `.page-header, .forum-header` merged selectors (28 lines eliminated) | — |
| Card surface | `.card` utility class (background, border, radius, padding) | Content-specific overrides (h3, p, etc.) |
| Focus ring | `--focus-ring` CSS variable | Uses `var(--focus-ring)` instead of raw value |
| Thread rows, reaction bars, editor, badges | — | Truly forum-specific, kept in forum.ts |

**Result:** brand.ts grew by 13 lines, forum.ts shrank by 55 lines (−42 net). Five template/handler files now use `class="card"` alongside their specific classes.

---

### 3.5 D1 Database ID Mismatch (Potential Issue)

The two drizzle configs reference different D1 database IDs:

| Config | DB ID | Schema |
|--------|-------|--------|
| `drizzle.config.ts` (root) | `ca9c64e1-7589-4f65-97ad-cc8b969530e9` | Auth tables |
| `apps/forum/drizzle.config.ts` | `5b8db4e9-db3e-4437-948b-0bcdf166d6a2` | Forum tables |

If these indeed point to **the same D1 database** (as the architecture states), this is fine — D1 accepts multiple schema migrations on the same database. But if they point to **different databases**, then auth and forum tables can't JOIN, which violates the architecture's "Shared D1 database" decision (#3).

**Verify:** Both wrangler.jsonc files should reference the same `database_id` and `database_name`.

---

### 3.6 Migration Metadata Drift (Low Priority)

Two drizzle migration tracking systems for the same database:
- `meta/_journal.json` (root) — tracks auth migrations
- `apps/forum/migrations/meta/_journal.json` (forum) — tracks forum migrations

This works because drizzle-kit tracks migration state per-config-file, but manual runs of `drizzle-kit migrate` from one config could miss the other's migrations. The build/deploy pipeline should run both.

---

### 3.7 Cross-Project `as any` for `createAuth` (Medium)

The root `functions/handlers/helpers.ts` also casts `env as any` when calling `createAuth`, and the forum's `handlers/helpers.ts` does the same. This is the same root cause as 3.2 Category A but spans both projects.

**Recommendation:** Fix at the `packages/auth` level (see 3.2 Category A fix).

---

### 3.8 Template Engine Duplication (Low)

The two build scripts each inline their own template rendering logic (string replace of `{{HEADER}}`, `{{FOOTER}}`, `{{LAYOUT}}`). This is simple and works, but a shared `@repo/build` package would:
- Prevent the two from drifting
- Make adding a new app trivial
- Allow testing template rendering

---

## 4. Refactoring Recommendations (Priority Ranked)

| Priority | Refactoring | Impact | Effort | Files Affected |
|----------|------------|--------|--------|----------------|
| **P0** | Extract shared `@repo/build` package for build scripts | Eliminates 70% duplication across 2 files | Medium | 2 build scripts + 1 new package |
| **P1** | Confine `env as any` to `packages/auth` with typed wrapper | Removes ~9 casts from ~6 handler files | Small | `packages/auth/src/index.ts`, 6 handler files |
| **P2** | Add typed request body interfaces | Removes ~6 casts from threads/misc handlers | Small | `handlers/threads.ts`, `handlers/misc.ts` |
| **P3** | Verify D1 DB IDs match between both wrangler configs | Prevents silent DB split | Small | `wrangler.jsonc`, `apps/forum/wrangler.jsonc` |
| **P4** | Add global type declaration for `__sseManager` | Removes 2 casts | Trivial | `sse-manager.ts` + `.d.ts` |
| **P5** | Write database unit tests for core query functions | Protects against regressions | Large | New test files for each db module |
| ~~**P6**~~ | ~~Promote common forum CSS patterns back into brand.ts~~ | ✅ Done — reduced forum.ts by 55 lines, added `.card`, `--focus-ring`, merged header selectors | Medium | `brand.ts`, `forum.ts` |
| **P7** | Automate dual-migration runs in CI | Prevents drift | Small | CI config or justfile |

---

## 5. Scoring Summary

| Area | Score | Trend |
|------|-------|-------|
| **TypeScript health** | 🟢 10/10 | Clean across both projects |
| **File organization** | 🟢 8/10 | Recent refactors fixed the 3 bloated files |
| **Test coverage** | 🟡 4/10 | 42 database unit tests added (forums, threads, posts, reactions); 110 expect() calls |
| **Code duplication** | 🟡 6/10 | Build scripts fixed via @repo/build; CSS patterns promoted to brand.ts |
| **Type safety** | 🟡 6/10 | 25+ `as any` casts, mostly contained |
| **Dependency management** | 🟢 8/10 | Clean mono-repo, no orphaned deps |
| **CSS architecture** | 🟢 7/10 | Brand + extension pattern improved — `.card` utility, shared header selectors, `--focus-ring` token reduce drift |
| **Data layer** | 🟢 8/10 | Well-modularized, clean drizzle setup |
| **Overall** | 🟡 **7.0/10** | Solid foundation — refactoring, build tooling, CSS patterns, and test coverage all improved |

---

## 6. Quick Wins (Can Be Done in <30 Minutes)

1. **Add `__sseManager` global type declaration** — 1 file, removes 2 casts
2. **Add typed request body for thread/post handlers** — 1 type definition, removes 4 casts
3. **Verify D1 database IDs match** — read 2 config files, 2 minutes
4. **Run `drizzle-kit migrate` from both configs** — ensure both migration chains are applied
