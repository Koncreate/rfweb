# Better Auth Audit

> **Last audited:** 2026-07-16
> **Audit scope:** `packages/auth/src/index.ts`, `packages/db/src/auth.schema.ts`, `worker-configuration.d.ts`, `apps/forum/worker-configuration.d.ts`, all 8 handler call-sites
> **Audit sources:** [Better Auth docs](https://better-auth.com/docs), [Drizzle adapter docs](https://better-auth.com/docs/adapters/drizzle), [Google provider docs](https://better-auth.com/docs/authentication/google), [better-auth-cloudflare docs](https://www.npmjs.com/package/better-auth-cloudflare)

---

## What was checked

| Area | Details |
|------|---------|
| **Schema completeness** | `users`, `sessions`, `accounts`, `verifications` tables — all 4 required by Better Auth |
| **Drizzle adapter** | `drizzleAdapter(db, { provider: "sqlite", usePlural: true })` |
| **withCloudflare plugin** | D1 binding, KV binding, cf properties |
| **Social providers** | Google OAuth configuration |
| **Rate limiting** | Config and KV-backed implementation |
| **Security hooks** | Turnstile CAPTCHA on sign-in/sign-up |
| **User additional fields** | `tier`, `subscriptionStatus`, `lsCustomerId`, `lsSubscriptionId`, `planName` |
| **Env type handling** | `createAuth(env as any, ...)` casts across 8 handler files — replaced with typed wrapper |
| **Env compatibility** | Root `Env` (required OAuth fields) vs forum `Env` (optional OAuth fields) |

---

## Issues found

### Resolved ✅

| Issue | Priority | Before | After | PR/commit |
|-------|----------|--------|-------|-----------|
| **`env as any` casts** | P0 | 8 scattered `createAuth(env as any, …)` calls in handler files | `createAuthFromEnv(env, …)` typed wrapper in `packages/auth/src/index.ts`. One `KV: any` in the type to handle monorepo module resolution quirks. | — |
| **Logger always on** | P0 | `logger: true` — every SQL query logged to stdout in production | `logger: !!env?.LOGGER` — opt-in via env var (add `LOGGER=true` to `wrangler.jsonc` vars for dev) | — |
| **Missing experimental joins** | P1 | No `experimental: { joins: true }` — get-session queries 2-3x slower | Added to `betterAuth` config via `withCloudflare` | — |
| **Missing Google prompt** | P1 | No `prompt` — Google auto-signs in with last-used account | `prompt: "select_account"` added — forces account picker each time | — |

### Not addressed

| Issue | Priority | Notes |
|-------|----------|-------|
| **Missing `accessType: "offline"`** | P3 | Required for refresh token support. Add if/when offline Google access (e.g., importing Google Docs) is needed. |
| **Google provider not optional in forum** | P4 | Forum's `Env` has `GOOGLE_CLIENT_ID?: string` but the root `Env` has `GOOGLE_CLIENT_ID: string` (required). The auth code handles this with a conditional — if the env var is missing, social providers are simply disabled. This is correct behavior. |
| **`{} as any` for drizzle fallback** | — | `createAuth()` (no args, for CLI schema generation) passes `{} as any` to drizzle. This is a Better Auth convention, not a leak — it's never used at runtime. |

---

## Architecture

### Auth package structure

```text
packages/auth/
  └── src/
      ├── index.ts      # createAuth(), createAuthFromEnv(), CreateAuthEnv type
      └── turnstile.ts   # getTurnstileToken(), verifyTurnstile()
```

### Re-export chain

```text
packages/auth/src/index.ts
  → apps/forum/src/auth/index.ts     (re-exports createAuthFromEnv)
    → apps/forum/functions/handlers/
        ├── helpers.ts                (imports from ../../src/auth)
        ├── fragments.ts              (imports from ./helpers)
        └── threads.ts                (imports from ./helpers)
  → functions/handlers/helpers.ts     (direct import from @repo/auth)
    → functions/[[path]].ts           (imports from ./helpers)
```

### Env type compatibility

Both root `Env` and forum `Env` types structurally satisfy `CreateAuthEnv`:

| Field | `CreateAuthEnv` | Root `Env` | Forum `Env` |
|-------|-----------------|------------|-------------|
| `DB` | `D1Database` | `D1Database` ✅ | `D1Database` ✅ |
| `KV` | `any` | `KVNamespace` ✅ | `KVNamespace` ✅ |
| `GOOGLE_CLIENT_ID` | `string?` | `string` (required) ✅ | `string?` ✅ |
| `GOOGLE_CLIENT_SECRET` | `string?` | `string` (required) ✅ | `string?` ✅ |
| `POSTHOG_PROJECT_API_KEY` | `string?` | `string` (required) ✅ | `string?` ✅ |

---

## Configuration reference

### Better Auth config (`packages/auth/src/index.ts`)

```typescript
betterAuth({
  baseURL,                                    // OAuth redirect base (set per-request from url.origin)
  ...withCloudflare(
    {
      cf: cf || {},
      d1: { db, options: { usePlural: true } },
      kv: env?.KV,
    },
    {
      experimental: { joins: true },
      database: drizzleAdapter(db, {           // Drizzle ORM adapter
        provider: "sqlite",
        usePlural: true,                       // Plural table names (users, sessions, accounts)
      }),
      emailAndPassword: { enabled: true },
      socialProviders: {
        google: {
          enabled: true,
          clientId: env.GOOGLE_CLIENT_ID,
          clientSecret: env.GOOGLE_CLIENT_SECRET,
          prompt: "select_account",
        },
      },                                        // Conditionally omitted if GOOGLE_CLIENT_ID missing
      rateLimit: { enabled: true, window: 60, max: 100 },
      hooks: {
        before: createAuthMiddleware(() => {    // Turnstile CAPTCHA on sign-in/sign-up
          // verifies challenge token before auth proceeds
        }),
      },
      user: {
        additionalFields: {
          tier:              { type: "string", defaultValue: "free" },
          subscriptionStatus: { type: "string", defaultValue: "none" },
          lsCustomerId:       { type: "string" },
          lsSubscriptionId:   { type: "string" },
          planName:           { type: "string" },
        },
      },
    }
  ),
})
```

### Schema tables (`packages/db/src/auth.schema.ts`)

| Table | Key columns | Relations |
|-------|-------------|-----------|
| **users** | id, name, email, emailVerified, image, tier, subscriptionStatus, lsCustomerId, lsSubscriptionId, planName, createdAt, updatedAt | hasMany sessions, hasMany accounts |
| **sessions** | id, token, userId, expiresAt, ipAddress, userAgent, timezone, city, country | belongsTo users |
| **accounts** | id, accountId, providerId, userId, accessToken, refreshToken, idToken, password | belongsTo users |
| **verifications** | id, identifier, value, expiresAt | — |

### Required environment variables

```bash
# Required (both sites)
DB=                         # D1 database binding
KV=                         # KV namespace binding

# Optional (gracefully degrades)
GOOGLE_CLIENT_ID=           # OAuth — missing = no social login
GOOGLE_CLIENT_SECRET=       # OAuth — missing = no social login
POSTHOG_PROJECT_API_KEY=    # Analytics — missing = no tracking
LOGGER=                     # Set "true" locally to see SQL queries (off by default)
```

---

## Runtime behavior

### Session resolution

1. Handler calls `createAuthFromEnv(env, undefined, url.origin)`
2. Better Auth reads the session cookie from request headers
3. With `experimental: { joins: true }`, the session query uses Drizzle relations instead of N+1 lookups
4. Returns user object with all `additionalFields` (tier, subscription status, etc.)

### Rate limiting

- KV-backed fixed window (60s)
- Read endpoints: 100 req/window
- Write endpoints: 10 req/window
- `POST /api/auth/*` paths are excluded (to avoid throttling OAuth flows)
- KV unavailability causes fail-open (site stays up)

### Turnstile CAPTCHA

- Verified on `POST /sign-in/email` and `POST /sign-up` only
- Token extracted from `Cf-Turnstile-Token` header
- Verifies against the Turnstile siteverify Worker
- Failed verification throws `APIError("BAD_REQUEST")` — Better Auth returns 400

---

## Development

### Enable SQL query logging

Add to `wrangler.jsonc` for the project you're debugging:

```jsonc
"vars": {
  "LOGGER": "true",
  // ...
}
```

### Regenerate auth schema

```bash
# Regenerates Drizzle migrations for auth tables
bun run auth:generate
```
