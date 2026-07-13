# Sapling Subscription Platform

Subscription platform using Sapling (islands), Datastar (hypermedia reactivity), Better Auth (auth), Polar (billing), deployed on Cloudflare Pages/Workers.

## Stack

| Layer | Technology | Purpose |
|-------|------------|---------|
| Frontend | Sapling Island + Datastar | Vanilla JS reactive UI, no framework |
| Auth | Better Auth + OAuth 2.1 | User authentication & session management |
| Payments | Polar | Subscription billing & customer management |
| Database | Cloudflare D1 | SQLite database users/sessions |
| Cache | Cloudflare KV | Session caching, secondary storage |
| Storage | Cloudflare R2 | File uploads (optional) |
| Compute | Cloudflare Workers | Serverless backend |

## Features

- ✅ Email/password authentication
- ✅ Google OAuth sign-in
- ✅ Polar subscription checkout
- ✅ Customer portal subscription management
- ✅ Real-time subscription status checking
- ✅ Waitlist email collection
- ✅ File upload support (R2)

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Create Cloudflare Resources

```bash
# D1 database for users
wrangler d1 create sapling-auth

# KV for sessions
wrangler kv:namespace create "KV"

# R2 for file uploads (optional)
wrangler r2 bucket put sapling-user-files
```

### 3. Configure Secrets

```bash
wrangler secret put POLAR_ACCESS_TOKEN
wrangler secret put POLAR_WEBHOOK_SECRET
wrangler secret put GOOGLE_CLIENT_ID
wrangler secret put GOOGLE_CLIENT_SECRET
```

### 4. Update wrangler.toml

Add generated IDs to `wrangler.toml`:

```toml
[[d1_databases]]
binding = "DB"
database_name = "sapling-auth"
database_id = "<id-from-create>"

[[kv_namespaces]]
binding = "KV"
id = "<id-from-create>"
```

### 5. Generate Schema

```bash
npm run auth:generate
# Generates src/db/auth.schema.ts
```

### 6. Deploy

```bash
wrangler deploy
```

## Polar Configuration

### Create Products

In [Polar Dashboard](https://dashboard.polar.sh):

| Slug | Price | Purpose |
|------|-------|---------|
| `conscript` | $5/mo | Entry tier |
| `knights` | $10/mo | Mid tier |
| `command` | $20/mo | Top tier |

### Configure Webhooks

- **Endpoint:** `https://your-domain.com/api/auth/polar/webhooks`
- **Events:** `order.paid`, `subscription.active`, `subscription.canceled`
- **Secret:** Copy to `POLAR_WEBHOOK_SECRET`

### Configure Google OAuth

- **Redirect URI:** `https://your-domain.com/api/auth/callback/google`

## API Endpoints

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/api/auth/sign-up/email` | POST | Create account |
| `/api/auth/sign-in/email` | POST | Sign in |
| `/api/auth/sign-in/social` | POST | OAuth sign in |
| `/api/auth/get-session` | GET | Get current session |
| `/api/auth/sign-out` | POST | Sign out |
| `/api/auth/checkout` | POST | Polar checkout |
| `/api/auth/customer/state` | GET | Check subscription |
| `/api/auth/customer/portal` | GET | Manage subscription |
| `/api/auth/polar/webhooks` | POST | Polar webhooks |
| `/api/collect-email` | POST | Store waitlist email |

## Project Structure

```
src/
├── auth/index.ts         # Better Auth config
├── db/
│   ├── index.ts          # DB client
│   └── schema.ts         # Extended schema
├── lib/auth-client.ts    # Frontend client
├── routes/
│   ├── +page.html        # Landing
│   ├── login/+page.html  # Sign in
│   ├── signup/+page.html # Sign up
│   └── premium/+page.html# Premium content
└── workers/index.ts      # Worker entry
```

## Frontend Usage

```javascript
// Sign up
await authClient.signUpEmail(email, password, name);

// Sign in
await authClient.signInEmail(email, password);
await authClient.signInSocial('google');

// Checkout
await authClient.checkout({ slug: 'conscript' });

// Check subscription
const { data } = await authClient.getCustomerState();
const isPremium = data?.activeSubscriptions?.length > 0;
```

## Documentation

- [Quick Reference](./docs/quick-reference.md)
- [Deployment Guide](./docs/deployment.md)
- [Auth Configuration](./docs/auth.md)
- [Polar Integration](./docs/polar.md)
- [Migration Guide](./MIGRATION.md)

## Development

```bash
# Dev server
wrangler dev

# Regenerate schema
npm run auth:generate

# Type check
npx tsc --noEmit
```