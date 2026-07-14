# Rhodesian Front Subscription Platform

Subscription platform using Sapling (islands), Datastar (hypermedia reactivity), Better Auth (auth), Polar (billing), deployed on Cloudflare Pages.

## Stack

| Layer | Technology | Purpose |
|-------|------------|---------|
| Frontend | Sapling Island + Datastar | Vanilla JS reactive UI, no framework |
| Auth | Better Auth + OAuth 2.1 | User authentication & session management |
| Payments | Polar | Subscription billing & customer management |
| Database | Cloudflare D1 | SQLite database users/sessions |
| Cache | Cloudflare KV | Session caching, secondary storage |
| Compute | Cloudflare Pages | Serverless platform with Functions |

## Features

- ✅ Email/password authentication
- ✅ Google OAuth sign-in
- ✅ Polar subscription checkout (Conscript/Knights/Command tiers)
- ✅ Customer portal subscription management
- ✅ Real-time subscription status checking
- ✅ Waitlist email collection (landing page)

## Pages

| Route | Purpose |
|-------|---------|
| `/` | Landing page - game intro, features, email capture |
| `/pricing` | Subscription plans with checkout buttons |
| `/account` | Sign in/up, user profile, subscription status |

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Create Cloudflare Resources

```bash
# D1 database
wrangler d1 create sapling-auth

# KV for sessions
wrangler kv:namespace create "KV"

# KV for leads
wrangler kv:namespace create "LEADS"
```

### 3. Set Secrets

```bash
wrangler secret put POLAR_ACCESS_TOKEN
wrangler secret put POLAR_WEBHOOK_SECRET
wrangler secret put GOOGLE_CLIENT_ID
wrangler secret put GOOGLE_CLIENT_SECRET
```

### 4. Configure Google OAuth

In Google Cloud Console:
- **Redirect URI:** `https://your-domain.com/api/auth/callback/google`
- **Return URL:** `https://your-domain.com/account`

### 5. Run Development Server

```bash
npm run dev
```

### 6. Deploy

```bash
npm run deploy
```

## Deployment with Smoke Test

For CI/CD or production deploys with a deploy-time smoke test, use [`just`](https://github.com/casey/just) — a Makefile alternative that's portable across local + any CI.

```bash
# Install just (macOS)
brew install just

# Install just (Windows)
choco install just

# Install just (Linux)
cargo install just
```

### Available Recipes

| Recipe | Purpose |
|--------|---------|
| `just` | List available recipes |
| `just test` | Run the test suite |
| `just dev` | Start the dev server |
| `just deploy` | Deploy to Cloudflare + run the smoke test |

### Deploy with Smoke Test

```bash
# Set the deployed URL (one-time)
export WORKER_URL=https://rkv.my-subdomain.workers.dev

# Or pass it at call time
just deploy WORKER_URL=https://rkv.my-subdomain.workers.dev
```

The `deploy` recipe:
1. Runs `wrangler deploy`
2. Curls `/` on the deployed URL
3. Fails the deploy if the response is not 200

### CI Integration

Any CI platform can wire the deploy in two steps:

```bash
# 1. Install just (see above for platform-specific commands)
# 2. Run the deploy recipe
just deploy WORKER_URL=$YOUR_DEPLOYED_URL
```

In GitHub Actions, add `cloudflare/wrangler-action@v3` to set the `CLOUDFLARE_API_TOKEN` secret, then call `just deploy` in a step.

### Local Testing

Test the smoke test recipe against the dev server without deploying:

```bash
# Start the dev server in one terminal
just dev

# Run the smoke test in another
just _smoke http://localhost:8787
```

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
├── auth/index.ts         # Better Auth config with Polar plugin
├── db/
│   └── auth.schema.ts    # Auth schema
├── pages/
│   ├── shared.ts         # CDN constants, header(), pageShell()
│   ├── landing.ts        # Landing page (hero, benefits, waitlist)
│   ├── pricing.ts        # Pricing page (plan cards, checkout)
│   └── account.ts        # Account page (sign in/up, profile)
├── scripts/
│   ├── landing.ts        # Landing page client-side JS
│   ├── pricing.ts        # Pricing page client-side JS
│   └── account.ts        # Account page client-side JS
├── styles/
│   └── brand.ts          # Brand CSS overrides
└── workers/index.ts      # Worker entry (routing + API handlers)
```

## Environment Variables

| Variable | Description |
|----------|-------------|
| `SUCCESS_REDIRECT_URL` | Auth success redirect (set in wrangler.toml) |
| `POLAR_ACCESS_TOKEN` | Polar API token |
| `POLAR_WEBHOOK_SECRET` | Webhook verification |
| `GOOGLE_CLIENT_ID` | Google OAuth client |
| `GOOGLE_CLIENT_SECRET` | Google OAuth secret |