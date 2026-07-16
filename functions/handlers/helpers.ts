/// <reference path="../../worker-configuration.d.ts" />

import { createAuthFromEnv } from "@repo/auth";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { schema, users as usersTable } from "@repo/db";
import { str } from "../../src/utils/str";

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  tier: string;
  subscriptionStatus: string;
  planName?: string | null;
  lsCustomerId?: string | null;
  lsSubscriptionId?: string | null;
  image: string | null;
};

export async function getSessionUser(
  request: Request,
  env: Env,
): Promise<SessionUser | null> {
  const auth = createAuthFromEnv(env, undefined, new URL(request.url).origin);
  const forwardHeaders = new Headers(request.headers);

  try {
    const sessionReq = new Request(
      new URL("/api/auth/get-session", request.url),
      { headers: forwardHeaders },
    );
    const sessionResp = await auth.handler(sessionReq);
    if (sessionResp.status !== 200) return null;
    const session = (await sessionResp.json()) as {
      user?: Partial<SessionUser> | null;
    };
    const u = session?.user;
    if (!u?.id) return null;
    return {
      id: u.id,
      email: u.email ?? "",
      name: u.name ?? "",
      tier: u.tier ?? "free",
      subscriptionStatus: u.subscriptionStatus ?? "none",
      planName: u.planName ?? null,
      lsCustomerId: u.lsCustomerId ?? null,
      lsSubscriptionId: u.lsSubscriptionId ?? null,
      image: u.image ?? null,
    };
  } catch {
    return null;
  }
}

export async function applyUserState(
  env: Env,
  userId: string,
  fields: Partial<{
    tier: string;
    subscriptionStatus: string;
    planName: string;
    lsCustomerId: string;
    lsSubscriptionId: string;
  }>,
): Promise<void> {
  const db = drizzle(env.DB, { schema, logger: false });
  const updates: Record<string, unknown> = { updatedAt: new Date() };
  if (fields.tier !== undefined) updates.tier = fields.tier;
  if (fields.subscriptionStatus !== undefined) updates.subscriptionStatus = fields.subscriptionStatus;
  if (fields.planName !== undefined) updates.planName = fields.planName === "" ? null : fields.planName;
  if (fields.lsCustomerId !== undefined) updates.lsCustomerId = fields.lsCustomerId === "" ? null : fields.lsCustomerId;
  if (fields.lsSubscriptionId !== undefined) updates.lsSubscriptionId = fields.lsSubscriptionId === "" ? null : fields.lsSubscriptionId;

  await db
    .update(usersTable)
    .set(updates)
    .where(eq(usersTable.id, userId));
}

export function parseVariants(raw: string | undefined): Record<string, string> {
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

export function tierFromVariant(env: Env, variantId: string | undefined): string {
  if (!variantId) return "free";
  const variants = parseVariants(env.LEMON_VARIANTS);
  const slug = Object.entries(variants).find(([, id]) => id === variantId)?.[0];
  if (!slug) return "free";
  return slug.startsWith("annual-") ? slug.slice("annual-".length) : slug;
}

export type LemonPayload = {
  meta?: {
    event_name?: string;
    custom_data?: { user_id?: string };
  };
  data?: {
    id?: string | number;
    attributes?: {
      status?: string;
      customer_id?: string | number;
      variant_id?: string | number;
      variant_name?: string;
    };
  };
};

export function mapEventToStatus(event: string): string {
  switch (event) {
    case "subscription_created":
    case "subscription_updated":
    case "subscription_resumed":
    case "subscription_payment_success":
      return "active";
    case "subscription_cancelled":
      return "canceled";
    case "subscription_expired":
      return "expired";
    case "subscription_payment_failed":
      return "past_due";
    case "subscription_paused":
      return "paused";
    default:
      return "none";
  }
}

export async function verifyLemonSignature(
  secret: string,
  rawBody: string,
  signatureHeader: string,
): Promise<boolean> {
  if (!signatureHeader) return false;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const hex = signatureHeader.trim().toLowerCase();
  if (!/^[0-9a-f]+$/.test(hex) || hex.length % 2 !== 0) return false;
  const sigBytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < sigBytes.length; i++) {
    sigBytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return crypto.subtle.verify("HMAC", key, sigBytes, encoder.encode(rawBody));
}

export async function track(
  key: string | undefined,
  event: string,
  properties: Record<string, unknown>,
): Promise<void> {
  if (!key) return;
  try {
    await fetch("https://us.i.posthog.com/capture/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: key,
        event,
        properties: { ...properties, $lib: "posthog-worker" },
      }),
    });
  } catch {

  }
}

export const CSP = [
  "default-src 'self'",
  // ── Scripts: app CDN, PostHog analytics, Turnstile CAPTCHA, Lemon checkout widget ──
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' cdn.jsdelivr.net https://us-assets.i.posthog.com https://challenges.cloudflare.com https://app.lemonsqueezy.com",
  // ── Styles: app CDN for Graffiti/Swiper ──
  "style-src 'self' 'unsafe-inline' cdn.jsdelivr.net",
  // ── Images + fonts: self + data URIs + any https ──
  "img-src 'self' data: https:",
  "font-src 'self' data:",
  // ── Connections: PostHog events API, app CDN (Datastar), Turnstile siteverify Worker ──
  "connect-src 'self' https://us.i.posthog.com https://us-assets.i.posthog.com https://cdn.jsdelivr.net https://turnstile-siteverify-rfweb.cptkong1.workers.dev",
  // ── Frames: Turnstile challenge iframe, Lemon Squeezy checkout overlay ──
  "frame-src https://challenges.cloudflare.com https://app.lemonsqueezy.com",
  "frame-ancestors 'none'",
  // Reporting: CSP violations sent to PostHog via same-origin handler
  "report-uri /api/csp-report",
  "base-uri 'self'",
].join("; ");
