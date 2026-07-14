/// <reference path="../worker-configuration.d.ts" />

import { createAuth } from "../src/auth";
import { str, bool } from "../src/utils/str";
import { contentPage } from "../src/pages/content";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { schema, users as usersTable } from "../src/db/auth.schema";

export const onRequest: PagesFunction<Env> = async ({ request, env }) => {
  const url = new URL(request.url);

  // ── API routes ──────────────────────────────────────────────────────

  if (url.pathname === "/api/auth/initial-state") {
    return handleInitialState(request, env);
  }

  if (url.pathname === "/api/auth/identify") {
    return handleIdentify(request, env);
  }

  if (url.pathname === "/api/checkout" && request.method === "POST") {
    return handleCheckout(request, env, url);
  }

  if (url.pathname === "/api/portal" && request.method === "GET") {
    return handlePortal(request, env);
  }

  if (url.pathname === "/api/lemon/webhook" && request.method === "POST") {
    return handleLemonWebhook(request, env);
  }

  if (url.pathname.startsWith("/api/auth")) {
    const auth = createAuth(env as any, undefined, url.origin);
    return auth.handler(request);
  }

  if (request.method === "POST" && url.pathname === "/api/collect-email") {
    return handleCollectEmail(request, env);
  }

  // ── Dynamic routes (not static HTML) ────────────────────────────────

  if (url.pathname === "/content") {
    return serveContent(request, env);
  }

  if (url.pathname === "/posthog.js") {
    return servePosthog(env);
  }

  // ── Everything else → 404 (static HTML handled by Pages) ────────────

  return new Response("Not found", { status: 404 });
};

// ---------------------------------------------------------------------------
// Lemon Squeezy — checkout creation
// ---------------------------------------------------------------------------
// POST /api/checkout
// Reads Better Auth session, looks up the variant for the requested slug,
// creates a checkout via the LS REST API with `checkout_data.custom.user_id`
// so webhooks round-trip back to the right user, and returns the signed URL.
// The client opens it via LemonSqueezy.Url.Open(url) — overlay widget.

async function handleCheckout(
  request: Request,
  env: Env,
  url: URL,
): Promise<Response> {
  const user = await getSessionUser(request, env);
  if (!user) {
    return new Response(JSON.stringify({ error: "Sign in required" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  let body: { slug?: string; amount?: number } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON body" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const slug = body.slug;
  if (!slug) {
    return new Response(JSON.stringify({ error: "Missing slug" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  // Decode the slugs→variant map (stored as JSON in wrangler vars)
  const variants = parseVariants(env.LEMON_VARIANTS);
  const variantId = variants[slug];
  if (!variantId) {
    return new Response(
      JSON.stringify({
        error: `No Lemon Squeezy variant configured for slug "${slug}". Set LEMON_VARIANTS in wrangler.`,
      }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }

  const apiKey = env.LEMON_SQUEEZY_API_KEY;
  if (!apiKey) {
    return new Response(JSON.stringify({ error: "Missing LEMON_SQUEEZY_API_KEY" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }

  const storeId = env.LEMON_STORE_ID;
  if (!storeId) {
    return new Response(JSON.stringify({ error: "Missing LEMON_STORE_ID" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }

  // LS requires both store and variant in the relationships block. Custom
  // data round-trips back in the webhook payload — that's how we link
  // webhooks to Better Auth users.
  const checkoutOptions: Record<string, unknown> = {};
  const productOptions: Record<string, unknown> = {
    redirect_url: `${url.origin}/account?checkout=success`,
  };

  if (body.amount && typeof body.amount === "number" && body.amount > 0) {
    // One-time payment with custom amount (donate flow). `custom_price`
    // lives on `checkout_options`, NOT `product_options` (LS rejects it
    // in the wrong place).
    checkoutOptions.custom_price = body.amount;
  }

  const checkoutBody = {
    data: {
      type: "checkouts",
      attributes: {
        checkout_options: checkoutOptions,
        checkout_data: {
          custom: { user_id: user.id },
        },
        product_options: productOptions,
      },
      relationships: {
        store: { data: { type: "stores", id: storeId } },
        variant: { data: { type: "variants", id: variantId } },
      },
    },
  };

  let resp: Response;
  try {
    resp = await fetch("https://api.lemonsqueezy.com/v1/checkouts", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/vnd.api+json",
        Accept: "application/vnd.api+json",
      },
      body: JSON.stringify(checkoutBody),
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: `Lemon Squeezy API unreachable: ${(err as Error).message}` }),
      { status: 502, headers: { "Content-Type": "application/json" } },
    );
  }

  const json = (await resp.json().catch(() => null)) as {
    data?: { attributes?: { url?: string } };
    errors?: { detail?: string }[];
  } | null;

  if (!resp.ok || !json?.data?.attributes?.url) {
    const detail = json?.errors?.[0]?.detail ?? `LS API ${resp.status}`;
    return new Response(
      JSON.stringify({ error: `Failed to create checkout: ${detail}` }),
      { status: resp.status === 401 ? 500 : 502, headers: { "Content-Type": "application/json" } },
    );
  }

  return new Response(
    JSON.stringify({ url: json.data.attributes.url }),
    { headers: { "Content-Type": "application/json" } },
  );
}

// ---------------------------------------------------------------------------
// Lemon Squeezy — customer portal URL
// ---------------------------------------------------------------------------
// GET /api/portal — requires an active subscription stored on the user
// record. Fetches the subscription from LS, returns data.attributes.urls
// .customer_portal. The URL is short-lived (regenerated per call).

async function handlePortal(request: Request, env: Env): Promise<Response> {
  const user = await getSessionUser(request, env);
  if (!user?.lsSubscriptionId) {
    return new Response(
      JSON.stringify({ error: "No active subscription found" }),
      { status: 404, headers: { "Content-Type": "application/json" } },
    );
  }

  const apiKey = env.LEMON_SQUEEZY_API_KEY;
  if (!apiKey) {
    return new Response(JSON.stringify({ error: "Missing LEMON_SQUEEZY_API_KEY" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }

  let resp: Response;
  try {
    resp = await fetch(
      `https://api.lemonsqueezy.com/v1/subscriptions/${user.lsSubscriptionId}`,
      {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          Accept: "application/vnd.api+json",
        },
      },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: `LS unreachable: ${(err as Error).message}` }),
      { status: 502, headers: { "Content-Type": "application/json" } },
    );
  }

  const json = (await resp.json().catch(() => null)) as {
    data?: { attributes?: { urls?: { customer_portal?: string } } };
    errors?: { detail?: string }[];
  } | null;

  if (!resp.ok || !json?.data?.attributes?.urls?.customer_portal) {
    return new Response(
      JSON.stringify({
        error: `Could not generate portal URL: ${json?.errors?.[0]?.detail ?? `LS ${resp.status}`}`,
      }),
      { status: resp.status === 401 ? 500 : 502, headers: { "Content-Type": "application/json" } },
    );
  }

  return new Response(
    JSON.stringify({ url: json.data.attributes.urls.customer_portal }),
    { headers: { "Content-Type": "application/json" } },
  );
}

// ---------------------------------------------------------------------------
// Lemon Squeezy — webhook receiver
// ---------------------------------------------------------------------------
// POST /api/lemon/webhook
// Verifies X-Signature (HMAC-SHA256 of raw body against LEMON_SQUEEZY_WEBHOOK_SECRET),
// parses payload, updates user.tier / subscriptionStatus / planName /
// lsCustomerId / lsSubscriptionId on the user record, and tracks PostHog.
// Important: read body as text BEFORE JSON.parse — HMAC is on raw bytes.

async function handleLemonWebhook(
  request: Request,
  env: Env,
): Promise<Response> {
  const secret = env.LEMON_SQUEEZY_WEBHOOK_SECRET;
  if (!secret) {
    return new Response("Missing webhook secret", { status: 500 });
  }

  const rawBody = await request.text();
  const signature = request.headers.get("x-signature") ?? "";

  const valid = await verifyLemonSignature(secret, rawBody, signature);
  if (!valid) {
    return new Response("Invalid signature", { status: 401 });
  }

  let payload: LemonPayload;
  try {
    payload = JSON.parse(rawBody) as LemonPayload;
  } catch {
    return new Response("Invalid JSON", { status: 400 });
  }

  const event = payload.meta?.event_name ?? "";
  const userId = payload?.meta?.custom_data?.user_id;

  // Always track via PostHog — useful for chart debugging later. Analytics
  // failures here are non-fatal (silently dropped inside `track`).
  await track(env.POSTHOG_PROJECT_API_KEY, event, {
    distinct_id: userId,
    subscription_id: payload.data?.id,
    variant_name: payload.data?.attributes?.variant_name,
    status: payload.data?.attributes?.status,
  });

  if (!userId) {
    // No user link — guest donate, test ping, or pre-signup event. Acknowledge.
    return new Response("ok (no user)", { status: 200 });
  }

  // One-time events (order_created, order_refunded) DO NOT change
  // subscription state — donate must not flip a paid user's tier to
  // "donate" or "free".
  if (event.startsWith("order_")) {
    return new Response("ok", { status: 200 });
  }

  const status = mapEventToStatus(event);
  const variantId = payload.data?.attributes?.variant_id?.toString();
  let tier = tierFromVariant(env, variantId);
  let planName = str(payload.data?.attributes?.variant_name, "");

  // Only assign lsSubscriptionId when this event actually carries a new
  // subscription identity. `undefined` here means "leave existing value
  // untouched" — important so cancel/pause/payment_failed don't wipe the
  // id and break the "Manage subscription" portal link.
  let lsSubscriptionId: string | undefined;
  if (
    event === "subscription_created" ||
    event === "subscription_updated" ||
    event === "subscription_resumed"
  ) {
    const id = str(payload.data?.id?.toString(), "");
    if (id) lsSubscriptionId = id;
  }

  // Expired = fully ended. Clear tier + planName + sub_id so the next
  // re-checkout creates a fresh LS subscription rather than reading stale
  // state. Canceled = still premium until period end, only flip status.
  if (status === "expired") {
    tier = "free";
    planName = "";
    lsSubscriptionId = "";
  }

  await applyUserState(env, userId, {
    tier,
    subscriptionStatus: status,
    planName,
    lsCustomerId: str(payload.data?.attributes?.customer_id?.toString(), "") || undefined,
    lsSubscriptionId,
  });

  return new Response("ok", { status: 200 });
}

// Verify HMAC-SHA256(rawBody, secret) constant-time against header signature.
async function verifyLemonSignature(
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
  // Header is hex (LS sends hex-encoded HMAC); decode to bytes.
  const hex = signatureHeader.trim().toLowerCase();
  if (!/^[0-9a-f]+$/.test(hex) || hex.length % 2 !== 0) return false;
  const sigBytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < sigBytes.length; i++) {
    sigBytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return crypto.subtle.verify("HMAC", key, sigBytes, encoder.encode(rawBody));
}

function mapEventToStatus(event: string): string {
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

async function applyUserState(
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
  // Empty strings mean "clear the field" — use null so we don't hold stale state.
  // (Customer ID is permanent; only clear if explicitly empty.)
  if (fields.planName !== undefined) updates.planName = fields.planName === "" ? null : fields.planName;
  if (fields.lsCustomerId !== undefined) updates.lsCustomerId = fields.lsCustomerId === "" ? null : fields.lsCustomerId;
  if (fields.lsSubscriptionId !== undefined) updates.lsSubscriptionId = fields.lsSubscriptionId === "" ? null : fields.lsSubscriptionId;

  await db
    .update(usersTable)
    .set(updates)
    .where(eq(usersTable.id, userId));
}

// Reverse LEMON_VARIANTS slugs->variantId map into variantId->slug, then
// strip the "annual-" prefix so annual and monthly share a tier.
function tierFromVariant(env: Env, variantId: string | undefined): string {
  if (!variantId) return "free";
  const variants = parseVariants(env.LEMON_VARIANTS);
  const slug = Object.entries(variants).find(([, id]) => id === variantId)?.[0];
  if (!slug) return "free";
  return slug.startsWith("annual-") ? slug.slice("annual-".length) : slug;
}

function parseVariants(raw: string | undefined): Record<string, string> {
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

// Loose typing for the LS webhook payload — only the slices we touch.
type LemonPayload = {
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

// ---------------------------------------------------------------------------
// PostHog
// ---------------------------------------------------------------------------

function servePosthog(env: Env): Response {
  const key = env.POSTHOG_PROJECT_API_KEY;
  const script = `!function(t,e){var o,n,p,r;e.__SV||(window.posthog&&window.posthog.__loaded)||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(\".\");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement(\"script\")).type=\"text/javascript\",p.crossOrigin=\"anonymous\",p.async=!0,p.src=s.api_host.replace(\".i.posthog.com\",\"-assets.i.posthog.com\")+\"/static/array.js\",(r=t.getElementsByTagName(\"script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a=\"posthog\",u.people=u.people||[],u.toString=function(t){var e=\"posthog\";return\"posthog\"!==a&&(e+=\".\"+a),t||(e+=\" (stub)\"),e},u.people.toString=function(){return u.toString(1)+\".people (stub)\"},o=\"init os ds Ie us vs ss ls capture calculateEventProperties register register_once register_for_session unregister unregister_for_session ws getFeatureFlag getFeatureFlagPayload getFeatureFlagResult isFeatureEnabled reloadFeatureFlags updateFlags updateEarlyAccessFeatureEnrollment getEarlyAccessFeatures on onFeatureFlags onSurveysLoaded onSessionId getSurveys getActiveMatchingSurveys renderSurvey displaySurvey cancelPendingSurvey canRenderSurvey canRenderSurveyAsync identify setPersonProperties group resetGroups setPersonPropertiesForFlags resetGroupPropertiesForFlags setGroupPropertiesForFlags resetGroupPropertiesForFlags reset get_distinct_id getGroups get_session_id get_session_replay_url alias set_config startSessionRecording stopSessionRecording sessionRecordingStarted captureException startExceptionAutocapture stopExceptionAutocapture loadToolbar get_property getSessionProperty bs ps createPersonProfile setInternalOrTestUser ys es $s opt_in_capturing opt_out_capturing has_opted_in_capturing has_opted_out_capturing get_explicit_consent_status is_capturing clear_opt_in_out_capturing cs debug M gs getPageViewId captureTraceFeedback captureTraceMetric Qr\".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);
posthog.init('${key}',{api_host:'https://us.i.posthog.com',defaults:'2026-01-30'});`;
  return new Response(script, {
    headers: {
      "Content-Type": "application/javascript",
      "Cache-Control": "public, max-age=300",
    },
  });
}

// ---------------------------------------------------------------------------
// Content page (subscription gated)
// ---------------------------------------------------------------------------

async function serveContent(
  request: Request,
  env: Env,
): Promise<Response> {
  const url = new URL(request.url);
  const isDevBypass = env.DEV_MODE === "true" && url.searchParams.has("dev");

  if (!isDevBypass) {
    const user = await getSessionUser(request, env);
    if (!user || user.tier === "free" || user.subscriptionStatus === "none") {
      return Response.redirect(new URL("/pricing", request.url).toString(), 302);
    }
  }

  return new Response(contentPage, {
    headers: {
      "Content-Type": "text/html",
      "Content-Security-Policy": CSP,
      "Cache-Control": "no-cache",
    },
  });
}

// ---------------------------------------------------------------------------
// Waitlist email collector
// ---------------------------------------------------------------------------

async function handleCollectEmail(
  request: Request,
  env: Env,
): Promise<Response> {
  const { email } = (await request.json()) as { email: string };

  if (!email || !email.includes("@")) {
    return new Response(JSON.stringify({ error: "Invalid email" }), { status: 400 });
  }

  const key = `lead:${Date.now()}:${crypto.randomUUID()}`;
  await env.LEADS.put(key, email);

  return new Response(
    `<p class="status status--active">Message received. Check your inbox for next steps.</p>`,
    { headers: { "Content-Type": "text/html" } },
  );
}

// ---------------------------------------------------------------------------
// Datastar initial-state SSE
// ---------------------------------------------------------------------------
// Now reads everything from the Better Auth user record. No more proxy
// through `/api/auth/customer/state` (Polar-specific).

async function handleInitialState(
  request: Request,
  env: Env,
): Promise<Response> {
  const user = await getSessionUser(request, env);

  const userName = str(user?.name, "Not set");
  const userEmail = str(user?.email, "");
  const userTier = str(user?.tier, "free");
  const userSubscriptionStatus = str(user?.subscriptionStatus, "none");
  const userPlanName = str(user?.planName, "");
  const activeSubscriptionStatus = user?.subscriptionStatus === "active" ? "active" : str(user?.subscriptionStatus, "none");
  const activeSubscriptionPlanName = user?.subscriptionStatus === "active" ? userPlanName : "";
  const hasActiveSubscription = bool(user?.subscriptionStatus === "active");

  const payload = JSON.stringify({
    user,
    userName,
    userEmail,
    userTier,
    userSubscriptionStatus,
    userPlanName,
    activeSubscriptionStatus,
    activeSubscriptionPlanName,
    hasActiveSubscription,
    loading: false,
    sessionChecked: true,
  });
  const sse = `event: datastar-patch-signals\ndata: signals ${payload}\n\n`;

  return new Response(sse, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
    },
  });
}

// ---------------------------------------------------------------------------
// User identity endpoint (PostHog)
// ---------------------------------------------------------------------------

async function handleIdentify(
  request: Request,
  env: Env,
): Promise<Response> {
  const user = await getSessionUser(request, env);
  if (!user) {
    return new Response("null", {
      headers: { "Content-Type": "application/json", "Cache-Control": "no-cache" },
    });
  }
  return new Response(
    JSON.stringify({
      id: user.id,
      email: user.email,
      name: user.name,
      tier: user.tier,
      image: user.image ?? null,
    }),
    { headers: { "Content-Type": "application/json", "Cache-Control": "no-cache" } },
  );
}

// ---------------------------------------------------------------------------
// Session helper
// ---------------------------------------------------------------------------

type SessionUser = {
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

async function getSessionUser(
  request: Request,
  env: Env,
): Promise<SessionUser | null> {
  const auth = createAuth(env as any, undefined, new URL(request.url).origin);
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

// ---------------------------------------------------------------------------
// PostHog server-side event capture
// ---------------------------------------------------------------------------

async function track(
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
    /* dropped */
  }
}

// ---------------------------------------------------------------------------
// CSP (used by the content page + any other dynamic HTML responses)
// ---------------------------------------------------------------------------
// Lemon Squeezy additions:
//   - script-src `app.lemonsqueezy.com` for /js/lemon.js loader
//   - frame-src `app.lemonsqueezy.com` for the overlay iframe
//   - connect-src `api.lemonsqueezy.com` (only used server-side; kept for parity)

const CSP = "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' cdn.jsdelivr.net https://us-assets.i.posthog.com https://challenges.cloudflare.com https://app.lemonsqueezy.com; style-src 'self' 'unsafe-inline' cdn.jsdelivr.net; img-src 'self' data: https:; font-src 'self' data:; connect-src 'self' https://us.i.posthog.com https://us-assets.i.posthog.com https://cdn.jsdelivr.net https://turnstile-siteverify-rfweb.cptkong1.workers.dev https://api.lemonsqueezy.com https://app.lemonsqueezy.com; frame-src https://challenges.cloudflare.com https://app.lemonsqueezy.com; frame-ancestors 'none'; base-uri 'self'";
