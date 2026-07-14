/// <reference types="@cloudflare/workers-types" />

// Shared Env type used by src/scripts/shared.ts (where `Env` is the Cloudflare
// global) AND functions/[[path]].ts (where Pages Function signatures reference
// it via `PagesFunction<Env>`). Pages Functions automatically get these
// bindings from wrangler.jsonc — D1, KV, vars, secrets.
//
// POLAR_* bindings were removed because the project integrated Lemon Squeezy
// in place of Polar. LEMON_SQUEEZY_* are wired into the wrangler.jsonc vars
// block (visible to vars + secrets) and consumed by functions/[[path]].ts.
interface Env {
  // D1 (Better Auth)
  DB: D1Database;

  // KV: KV is the secondary-storage binding consumed by better-auth-cloudflare
  // for rate-limiting; LEADS stores waitlist emails from /api/collect-email.
  KV: KVNamespace;
  LEADS: KVNamespace;

  // OAuth
  GOOGLE_CLIENT_ID: string;
  GOOGLE_CLIENT_SECRET: string;

  // PostHog (vars + clie served at /posthog.js)
  POSTHOG_PROJECT_API_KEY: string;

  // Lemon Squeezy (vars + secrets)
  LEMON_SQUEEZY_API_KEY: string;
  LEMON_SQUEEZY_WEBHOOK_SECRET: string;
  LEMON_STORE_ID: string;
  LEMON_VARIANTS: string;

  // Local-only — read by serveContent in functions/[[path]].ts when
  // querying ?dev to bypass subscription gating. Never set in production.
  DEV_MODE?: string;
}
