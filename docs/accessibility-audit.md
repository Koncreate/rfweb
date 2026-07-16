# Accessibility & Keyboard Navigation Audit

**Last updated:** 2026-07-16 (P0, P1, P2 all fixed)  \
**Scope:** Main site (`https://rkv.pages.dev/`) + Forum (`https://rfweb-forum.pages.dev/`)  \
**Method:** Chrome DevTools a11y tree + keyboard tab inspection via automated browser agent

---

## 1. Pages Inspected

| Page | URL | Status |
|------|-----|--------|
| Main site landing | `https://rkv.pages.dev/` | ✅ Inspected |
| Main site account | `https://rkv.pages.dev/account` | ✅ Inspected |
| Forum landing | `https://rfweb-forum.pages.dev/` | ✅ Inspected |
| Forum thread | `https://rfweb-forum.pages.dev/t/v1-0-is-now-live` | ✅ Inspected |

---

## 2. Summary of Findings

| ID | Issue | Severity | Affected Pages | Est. Effort | Status |
|----|-------|----------|---------------|-------------|--------|
| A11Y-01 | Missing focus indicators on interactive elements | 🔴 P0 | All 4 | Low | ✅ Fixed |
| A11Y-02 | Form inputs lack explicit label association | 🔴 P0 | Account, contact forms | Low | ✅ Fixed |
| A11Y-03 | Hero images missing alt text | 🔴 P0 | Main site landing | Low | ✅ Fixed |
| A11Y-04 | Dynamic content no aria-live region | 🟡 P1 | Forum pages | Low | ✅ Fixed |
| A11Y-05 | Form status messages not announced | 🟡 P1 | All pages with forms | Low | ✅ Fixed |
| A11Y-06 | Weak heading hierarchy on thread page | 🟡 P2 | Forum thread | Low | ✅ Fixed |
| A11Y-07 | Skip link focus behavior inconsistent | 🟢 P3 | Forum pages | Low | ✅ Fixed |
| A11Y-08 | Thread action buttons conditional visibility | 🟢 P3 | Forum thread | Medium | ❌ Not started |

---

## 3. Detailed Findings

### A11Y-01 🔴 Missing focus indicators — ✅ Fixed

**Issue:** Most interactive elements (buttons, links, form inputs) had `outline: none` or no visible focus ring.

**Fix applied:**
- Added global `:focus-visible` rule to `packages/styles/src/brand.ts` with `--focus-outline` and `--focus-outline-offset` CSS variables
- Added `:focus:not(:focus-visible)` rule to suppress mouse-click outlines while preserving keyboard focus
- Removed `outline: none` from `.search-field input[type="search"]` in `apps/forum/src/styles/forum.ts`
- Changed `.search-field input[type="search"]:focus` to `:focus-visible`

**Files changed:**
- `packages/styles/src/brand.ts`
- `apps/forum/src/styles/forum.ts`

---

### A11Y-02 🔴 Form inputs lack explicit label association — ✅ Fixed

**Issue:** Inputs used implicit/placeholder labels instead of proper `<label for="...">` with matching `id`.

**Fix applied:**
- `src/html/pages/index.html`: Waitlist email + donate amount — changed from implicit to explicit `for`/`id`
- `src/html/pages/account.html`: Sign-in (email, password) + Sign-up (name, email, password) — added explicit `for`/`id`
- Forum forms already had proper labels — no changes needed

**Files changed:**
- `src/html/pages/index.html`
- `src/html/pages/account.html`

---

### A11Y-03 🔴 Hero images missing alt text — ✅ Fixed

**Issue:** Hero carousel slides had no accessible descriptions for their background images.

**Fix applied:**
- Added `aria-label` to all 3 hero slides describing the background image content
- `role="img"` was considered but removed during review (it would hide child `<h1>` and `<p>` text from screen readers)

**File changed:**
- `src/html/pages/index.html`

---

### A11Y-04 🟡 No aria-live for dynamic content — ✅ Fixed

**Issue:** Datastar fragment containers had no `aria-live` region for announcing loaded content.

**Fix applied:**
- Added `aria-live="polite"` to 7 Datastar containers across 5 forum templates:
  - `forum/index.html`: `#category-list`, `#recent-threads`
  - `forum/forum.html`: `#thread-list`
  - `forum/thread.html`: `#thread-meta`, `#post-list`
  - `forum/search.html`: `#search-results`
  - `forum/account.html`: loading `<p>`

**Note:** For a more durable solution, the server-side fragment handlers should also include `aria-live="polite"` on their wrapper elements, since Datastar's merge mode replaces the container element entirely on some update types.

---

### A11Y-05 🟡 Form status messages not announced — ✅ Fixed

**Issue:** Form status paragraphs were hidden without proper live region announcements.

**Fix applied:**
- All form status/error `<p>` elements already had `role="alert"` (which implies `aria-live="assertive"`)
- Added `aria-live="polite"` was initially added during fix, then **removed during review** because `role="alert"` already implies assertive priority, and adding `aria-live="polite"` would downgrade urgency

**Result:** All form status elements use `role="alert"` only — native assertive priority preserved.

---

### A11Y-06 🟡 Weak heading hierarchy on thread page — ✅ Fixed

**Issue:** The thread page had only 1 `<h2>` ("Posts") for screen reader heading navigation.

**Fix applied:**
- Added 3 new `<h2 class="sr-only">` headings wrapped in `<section>` containers:
  1. "Thread actions" — toolbar with Bookmark, Edit, Lock, Pin, Delete buttons
  2. "Edit thread title" — title editing form
  3. "Post a reply" — reply form (preserved existing visible `<h3>` inside form)
- Each section uses `aria-labelledby` pointing to its heading
- `data-show` attributes moved to `<section>` wrappers so headings are hidden when content is hidden

**Resulting heading hierarchy:**
```
h1 — Thread title (visible)
h2 — Thread actions (sr-only)
h2 — Edit thread title (sr-only)
h2 — Posts (sr-only)
h2 — Post a reply (sr-only)
  h3 — Post a reply (visible)
```

**File changed:**
- `apps/forum/src/html/pages/thread.html`

---

### A11Y-07 🟢 Skip link focus behavior — ✅ Fixed

**Issue:** Skip-to-content link existed but `href="#main"` only scrolled without moving keyboard focus in some browsers.

**Fix applied:**
- Added `onclick="document.getElementById('main').focus()"` to skip links on both sites
- Added `tabindex="-1"` to `<main id="main">` so it can receive programmatic focus
- This is the standard WCAG 2.1 pattern (Technique G1 + C15)

**Files changed:**
- `src/html/partials/header.html` — onclick handler on skip link
- `src/html/layout.html` — tabindex="-1" on `<main>`
- `apps/forum/src/html/layout.html` — both changes

---

### A11Y-08 🟢 Thread action buttons conditional visibility

**Issue:** Thread action buttons (Bookmark, Edit, Lock, Pin, Delete) use `data-show` bindings that conditionally display them. Keyboard users may not reach these buttons if they appear after keyboard focus has passed them.

**Fix:** Ensure Datastar signals trigger a focus management event when buttons appear. Alternatively, always render the buttons and visually hide them.

---

## 4. What Was Tested (and What Wasn't)

### Tested
- [x] Tab order across all pages
- [x] Focus indicator visibility
- [x] Skip link functionality
- [x] Form label associations
- [x] ARIA landmark usage
- [x] Heading hierarchy
- [x] Dialog modal behavior (focus trap, ESC close)
- [x] Color contrast (body text)
- [x] Alt text on images
- [x] Dynamic content loading states

### Not tested (blocked)
- [ ] **Lexical editor keyboard accessibility** — Reply form requires authentication, not visible in unauthenticated state
- [ ] **Screen reader full flow** (NVDA/VoiceOver) — Requires manual testing
- [ ] **INP / Interaction to Next Paint** — Requires performance tracing tool (MCP not available)
- [ ] **Zoom/resize behavior** at 200%+ — Manual visual check needed
- [ ] **Color-blind contrast simulation** — Requires DevTools rendering emulation

---

## 5. Fix Checklist

### P0 — Must fix before next deploy

- [x] **A11Y-01:** Add `:focus-visible` to brand.css / forum.ts
  - Files: `packages/styles/src/brand.ts`, `apps/forum/src/styles/forum.ts`
  - Status: ✅ Completed
- [x] **A11Y-02:** Add `id`/`for` on all form inputs
  - Files: `src/html/pages/index.html`, `src/html/pages/account.html`
  - Status: ✅ Completed
- [x] **A11Y-03:** Add `aria-label` to hero slides
  - File: `src/html/pages/index.html`
  - Status: ✅ Completed

### P1 — Fix this week

- [x] **A11Y-04:** Add `aria-live="polite"` to Datastar loading containers
  - Files: 5 forum page templates (7 containers)
  - Status: ✅ Completed
- [x] **A11Y-05:** Add form status live regions
  - Files: All page templates with forms
  - Status: ✅ Completed (uses native `role="alert"` assertive priority)

### P2 — Fix this sprint

- [x] **A11Y-06:** Add section headings for thread actions + reply form
  - File: `apps/forum/src/html/pages/thread.html`
  - Status: ✅ Completed

### P3 — Polish

- [ ] **A11Y-07:** Improve skip link focus management
  - Status: ❌ Not started
- [ ] **A11Y-08:** Verify thread action button keyboard reachability
  - Status: ❌ Not started

---

## 6. Files Changed

| File | Issues Fixed | Change type |
|------|-------------|-------------|
| `packages/styles/src/brand.ts` | A11Y-01 | CSS: global `:focus-visible` + `:focus:not(:focus-visible)` |
| `apps/forum/src/styles/forum.ts` | A11Y-01 | CSS: removed `outline:none`, changed `:focus` to `:focus-visible` |
| `src/html/pages/index.html` | A11Y-02, A11Y-03 | HTML: form labels, hero `aria-label` |
| `src/html/pages/account.html` | A11Y-02 | HTML: form labels (`for`/`id`) |
| `apps/forum/src/html/pages/index.html` | A11Y-04 | HTML: `aria-live="polite"` on Datastar containers |
| `apps/forum/src/html/pages/forum.html` | A11Y-04 | HTML: `aria-live="polite"` on thread list |
| `apps/forum/src/html/pages/thread.html` | A11Y-04, A11Y-06 | HTML: `aria-live`, sr-only headings, section wrappers |
| `apps/forum/src/html/pages/search.html` | A11Y-04 | HTML: `aria-live="polite"` on search results |
| `apps/forum/src/html/pages/account.html` | A11Y-04 | HTML: `aria-live="polite"` on loading |
