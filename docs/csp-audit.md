# Content Security Policy (CSP) Reference

> **Last audited:** 2026-07-16
> **Scope:** Main site (`functions/handlers/helpers.ts`) and Forum (`apps/forum/functions/_middleware.ts`)
> **Applies to:** All HTML pages + `text/html` fragment responses

---

## CSP strings

### Main site

```ts
export const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' cdn.jsdelivr.net https://us-assets.i.posthog.com https://challenges.cloudflare.com https://app.lemonsqueezy.com",
  "style-src 'self' 'unsafe-inline' cdn.jsdelivr.net",
  "img-src 'self' data: https:",
  "font-src 'self' data:",
  "connect-src 'self' https://us.i.posthog.com https://us-assets.i.posthog.com https://cdn.jsdelivr.net https://turnstile-siteverify-rfweb.cptkong1.workers.dev",
  "frame-src https://challenges.cloudflare.com https://app.lemonsqueezy.com",
  "frame-ancestors 'none'",
  "base-uri 'self'",
].join("; ");
```

### Forum

```ts
const FORUM_CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://cdn.jsdelivr.net https://challenges.cloudflare.com",
  "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net",
  "img-src 'self' data: https:",
  "font-src 'self' data:",
  "connect-src 'self' https://cdn.jsdelivr.net",
  "frame-src https://challenges.cloudflare.com",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
].join("; ");
```

---

## Origin registry

Every origin across both CSPs, with evidence for why it's needed.

### `cdn.jsdelivr.net`

| Property | Value |
|----------|-------|
| **Directives** | `script-src`, `style-src`, `connect-src` |
| **Used in** | Main site + Forum |
| **Load type** | `<script>`, `<link>`, possibly `fetch()` via Datastar |

Loaded from this origin:

| Resource | Type | Where |
|----------|------|-------|
| `https://cdn.jsdelivr.net/npm/@drop-in/graffiti@4.30.0/dist/minimal.css` | `<link>` stylesheet | All pages |
| `https://cdn.jsdelivr.net/gh/starfederation/datastar@1.0.2/bundles/datastar.js` | `<script type="module">` | All pages |
| `https://cdn.jsdelivr.net/npm/sapling-island@0.2.2` | `<script type="module">` | Main site only |
| `https://cdn.jsdelivr.net/npm/swiper@11/swiper-bundle.min.css` | `<link>` stylesheet | Main site only |
| `https://cdn.jsdelivr.net/npm/swiper@11/swiper-bundle.min.js` | `<script src>` (defer) | Main site only |

**`connect-src` note:** jsDelivr is included in `connect-src` conservatively. Datastar uses EventSource (SSE) which is governed by `connect-src`, but the EventSource connects to the **same origin** (the Worker), not to jsDelivr. If Datastar makes no `fetch()` calls to jsDelivr, this could be removed. Keeping it is harmless.

---

### `challenges.cloudflare.com`

| Property | Value |
|----------|-------|
| **Directives** | `script-src`, `frame-src` |
| **Used in** | Main site + Forum |
| **Load type** | `<script>`, dynamic `<iframe>` |

Turnstile CAPTCHA widget. The API script is loaded as:
```html
<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>
```

The script dynamically creates iframes pointing to `challenges.cloudflare.com` for the CAPTCHA challenge. Both `script-src` (for the JS) and `frame-src` (for the iframe) are required. Without `frame-src`, the CAPTCHA widget renders as a blocked/empty frame.

Used on: sign-in, sign-up, contact form, create thread, reply form (forum), waitlist form (main site).

---

### `us-assets.i.posthog.com`

| Property | Value |
|----------|-------|
| **Directives** | `script-src`, `connect-src` |
| **Used in** | Main site only |
| **Load type** | Dynamic `<script>` injection |

PostHog analytics script. The server-generated `posthog.js` contains:
```js
p.src = s.api_host.replace(".i.posthog.com", "-assets.i.posthog.com") + "/static/array.js"
```

This replaces `us.i.posthog.com` with `us-assets.i.posthog.com` to load the PostHog JS client from the asset CDN. `connect-src` may be needed for the script's own dynamic loading mechanism.

---

### `us.i.posthog.com`

| Property | Value |
|----------|-------|
| **Directives** | `connect-src` |
| **Used in** | Main site only |
| **Load type** | `fetch()` (browser + Worker) |

**Browser side:** The PostHog JS client sends analytics events to `https://us.i.posthog.com/capture/` via `fetch()`. Required for:
- Page view tracking
- User sign-in/sign-up events
- Checkout click/success events
- Waitlist email submission events

**Worker side:** `functions/handlers/helpers.ts` also calls `fetch("https://us.i.posthog.com/capture/", ...)` for server-side event tracking (Lemon webhook to PostHog). Worker `fetch()` is **not** governed by CSP, so this doesn't require the `connect-src` entry — but the browser-side PostHog client does.

---

### `app.lemonsqueezy.com`

| Property | Value |
|----------|-------|
| **Directives** | `script-src`, `frame-src` |
| **Used in** | Main site only |
| **Load type** | `<script>`, dynamic `<iframe>` / popup |

Lemon Squeezy checkout widget. Loaded as:
```html
<script src="https://app.lemonsqueezy.com/js/lemon.js" defer></script>
```

When the user clicks a checkout button, `LemonSqueezy.Url.Open(data.url)` opens a checkout overlay (iframe) or redirect. Per the Lemon Squeezy docs, the SDK **does not** make `fetch()`/XHR calls — it only loads the initial script and opens iframes/popups. Therefore `connect-src` is **not** needed (confirmed by audit and vendor docs).

**`connect-src` note:** Was in `connect-src` originally but removed during audit — server-side API calls (`api.lemonsqueezy.com`) were being blocked as a side effect of including it, which is irrelevant because Worker fetch is not governed by CSP.

---

### `turnstile-siteverify-rfweb.cptkong1.workers.dev`

| Property | Value |
|----------|-------|
| **Directives** | `connect-src` |
| **Used in** | Main site only |
| **Load type** | `fetch()` (browser) |

Turnstile siteverify Worker endpoint. Called from client-side JS (`landing.js`, `shared.js`) via:
```js
const verifyResp = await fetch(TURNSTILE_VERIFY_URL, { ... });
```

This verifies Turnstile tokens before submitting sensitive forms (waitlist email). Without this in `connect-src`, the browser blocks the `fetch()` call and the form submission fails.

**Forum note:** The forum does **not** call this Worker from the browser. Instead, forum handlers (`threads.ts`, `misc.ts`) receive the Turnstile token via `x-turnstile-token` header and verify it server-side via `verifyTurnstile()` from `@repo/auth`. The server-side call happens in the Worker runtime, not the browser, so `connect-src` isn't needed.

---

### `api.lemonsqueezy.com`

| Property | Value |
|----------|-------|
| **Directives** | Removed from CSP during audit |
| **Used in** | **Server-side only** |
| **Load type** | `fetch()` (Worker) |

Lemon Squeezy REST API. Called from `functions/handlers/lemon.ts`:
```ts
fetch("https://api.lemonsqueezy.com/v1/checkouts", { ... })
fetch(`https://api.lemonsqueezy.com/v1/subscriptions/${id}`, { ... })
```

These calls happen in the **Cloudflare Worker runtime**, not in the browser. CSP `connect-src` only applies to browser-side `fetch()`/`XHR`. Therefore **no CSP entry is needed**.

---

## Cross-reference: main site vs forum

| Feature | Main site CSP | Forum CSP | Notes |
|---------|--------------|-----------|-------|
| `default-src 'self'` | ✅ | ✅ | Baseline |
| `script-src` | ✅ | ✅ | `'unsafe-inline'`, `'unsafe-eval'`, `cdn.jsdelivr.net`, `challenges.cloudflare.com` |
| PostHog origins | ✅ `us-assets.i.posthog.com` | ❌ | Forum doesn't use PostHog |
| Lemon script | ✅ `app.lemonsqueezy.com` | ❌ | Forum doesn't have Lemon checkout |
| `style-src` | ✅ | ✅ | Both: `'self' 'unsafe-inline' cdn.jsdelivr.net` |
| `connect-src` | ✅ PostHog, jsDelivr, Turnstile verify | ✅ jsDelivr only | Forum verifies Turnstile server-side |
| `frame-src` | ✅ `challenges.cloudflare.com`, `app.lemonsqueezy.com` | ✅ `challenges.cloudflare.com` | Forum doesn't have Lemon overlay |
| `form-action 'self'` | ❌ | ✅ | Forum has HTML POST forms; main site uses Datastar SSE for form submissions |
| `frame-ancestors 'none'` | ✅ | ✅ | Both prevent clickjacking |
| `base-uri 'self'` | ✅ | ✅ | Both prevent base URI injection |

---

## Deployment notes

### CSP is applied dynamically

The CSP header is not hardcoded into HTML at build time. It's set by the middleware at request time:

- **Main site:** `functions/handlers/helpers.ts:CSP` is imported and set on HTML responses
- **Forum:** `apps/forum/functions/_middleware.ts:FORUM_CSP` is set on HTML + fragment responses

### No Report-URI / report-to

Neither CSP includes `report-uri` or `report-to` directives. Violations are silently blocked. To add violation reporting:

```ts
"report-uri https://example.com/csp-violation",
```

or use the newer `report-to` directive with a `Reporting-Endpoints` header.

### Unprefixed directives

`script-src` is unprefixed (no `script-src-elem` or `script-src-attr`). The CSP 2+ spec allows granular sub-directives, but the unprefixed form covers both. `style-src` similarly covers all style-loading.

### `'unsafe-inline'` and `'unsafe-eval'`

These are required because:
- Datastar/Graffiti use inline scripts and dynamic evaluation
- `'unsafe-inline'` in `style-src` is needed for Graffiti's dynamic style injection
- Removing these would require significant refactoring to use nonce-based or hash-based CSP
