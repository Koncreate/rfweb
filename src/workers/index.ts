/// <reference path="../../worker-configuration.d.ts" />

import { createAuth } from "../auth";
import { str, bool } from "../utils/str";
import { landingPage } from "../pages/landing";
import { pricingPage } from "../pages/pricing";
import { accountPage } from "../pages/account";
import { contentPage, contentScript } from "../pages/content";
import { brandCSS } from "../styles/brand";
import { landingScript } from "../scripts/landing";
import { pricingScript } from "../scripts/pricing";
import { accountScript } from "../scripts/account";
import { sharedScript } from "../scripts/shared";

// ---------------------------------------------------------------------------
// CSP
// ---------------------------------------------------------------------------
// Inline scripts/styles are used throughout (Datastar expressions, brand CSS
// injected via <script>/<style>). Sapling and Datastar are loaded from the
// jsdelivr CDN. PostHog telemetry goes to us.i.posthog.com.
const CSP = "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' cdn.jsdelivr.net https://us-assets.i.posthog.com https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline' cdn.jsdelivr.net; img-src 'self' data: https:; font-src 'self' data:; connect-src 'self' https://us.i.posthog.com https://turnstile-siteverify-rfweb.cptkong1.workers.dev; frame-src https://challenges.cloudflare.com; frame-ancestors 'none'; base-uri 'self'";

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

const pages: Record<string, string> = {
  "/": landingPage,
  "/pricing": pricingPage,
  "/account": accountPage,
};

export default {
  async fetch(
    request: Request,
    env: Env,
  ): Promise<Response> {
    const url = new URL(request.url);

    const page = pages[url.pathname];
    if (page) {
      return new Response(page, {
        headers: {
          "Content-Type": "text/html",
          "Content-Security-Policy": CSP,
          "Cache-Control": "public, max-age=60, s-maxage=60",
        },
      });
    }

    if (url.pathname === "/brand.css") {
      return new Response(brandCSS, {
        headers: {
          "Content-Type": "text/css",
          "Cache-Control": "public, max-age=300",
        },
      });
    }

    if (url.pathname === "/landing.js") {
      return new Response(landingScript, {
        headers: {
          "Content-Type": "application/javascript",
          "Cache-Control": "public, max-age=300",
        },
      });
    }

    if (url.pathname === "/pricing.js") {
      return new Response(pricingScript, {
        headers: {
          "Content-Type": "application/javascript",
          "Cache-Control": "public, max-age=300",
        },
      });
    }

    if (url.pathname === "/account.js") {
      return new Response(accountScript, {
        headers: {
          "Content-Type": "application/javascript",
          "Cache-Control": "public, max-age=300",
        },
      });
    }

    if (url.pathname === "/content.js") {
      return new Response(contentScript, {
        headers: {
          "Content-Type": "application/javascript",
          "Cache-Control": "public, max-age=300",
        },
      });
    }

    if (url.pathname === "/shared.js") {
      return new Response(sharedScript, {
        headers: {
          "Content-Type": "application/javascript",
          "Cache-Control": "public, max-age=300",
        },
      });
    }

    if (url.pathname === "/content") {
      return serveContent(request, env);
    }

    if (url.pathname === "/posthog.js") {
      const key = env.POSTHOG_PROJECT_API_KEY;
      const script = `!function(t,e){var o,n,p,r;e.__SV||(window.posthog&&window.posthog.__loaded)||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],u.toString=function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e},u.people.toString=function(){return u.toString(1)+".people (stub)"},o="init os ds Ie us vs ss ls capture calculateEventProperties register register_once register_for_session unregister unregister_for_session ws getFeatureFlag getFeatureFlagPayload getFeatureFlagResult isFeatureEnabled reloadFeatureFlags updateFlags updateEarlyAccessFeatureEnrollment getEarlyAccessFeatures on onFeatureFlags onSurveysLoaded onSessionId getSurveys getActiveMatchingSurveys renderSurvey displaySurvey cancelPendingSurvey canRenderSurvey canRenderSurveyAsync identify setPersonProperties group resetGroups setPersonPropertiesForFlags resetPersonPropertiesForFlags setGroupPropertiesForFlags resetGroupPropertiesForFlags reset get_distinct_id getGroups get_session_id get_session_replay_url alias set_config startSessionRecording stopSessionRecording sessionRecordingStarted captureException startExceptionAutocapture stopExceptionAutocapture loadToolbar get_property getSessionProperty bs ps createPersonProfile setInternalOrTestUser ys es $s opt_in_capturing opt_out_capturing has_opted_in_capturing has_opted_out_capturing get_explicit_consent_status is_capturing clear_opt_in_out_capturing cs debug M gs getPageViewId captureTraceFeedback captureTraceMetric Qr".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);
posthog.init('${key}',{api_host:'https://us.i.posthog.com',defaults:'2026-01-30'});`;
      return new Response(script, {
        headers: {
          "Content-Type": "application/javascript",
          "Cache-Control": "public, max-age=300",
        },
      });
    }

    if (url.pathname === "/api/auth/initial-state") {
      return handleInitialState(request, env);
    }

    if (url.pathname === "/api/auth/identify") {
      return handleIdentify(request, env);
    }

    if (url.pathname.startsWith("/api/auth")) {
      // Cast: the global `Env` in worker-configuration.d.ts and the inline
      // env type in createAuth() resolve `KVNamespace` from different scopes
      // (ambient global vs explicit import) and TS treats them as distinct
      // types. Runtime is unaffected.
      const auth = createAuth(env as any, undefined, getBaseURL(request));
      return auth.handler(request);
    }

    if (request.method === "POST" && url.pathname === "/api/collect-email") {
      return handleCollectEmail(request, env);
    }

    return new Response("Not found", { status: 404 });
  },
} satisfies ExportedHandler<Env>;

function getBaseURL(request: Request): string {
  return new URL(request.url).origin;
}

// Subscription gating middleware. Checks the session cookie for an active
// subscription and redirects to /pricing if the user is not subscribed.
//
// Dev mode: when DEV_MODE=true (set in .dev.vars, read locally by wrangler)
// and the request includes ?dev in the query string, auth is skipped so you
// can preview the gated page without setting up Google OAuth or Polar.
// .dev.vars is never deployed, so this has no effect in production.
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

async function handleCollectEmail(
  request: Request,
  env: Env,
): Promise<Response> {
  const { email } = (await request.json()) as { email: string };

  if (!email || !email.includes("@")) {
    console.log(JSON.stringify({ event: "collect_email_invalid", email: email.substring(0, 3) + "..." }));
    return new Response(JSON.stringify({ error: "Invalid email" }), {
      status: 400,
    });
  }

  const key = `lead:${Date.now()}:${crypto.randomUUID()}`;
  await env.LEADS.put(key, email);

  console.log(JSON.stringify({ event: "collect_email_stored", key }));

  return new Response(
    `<p class="status status--active">Message received. Check your inbox for next steps.</p>`,
    {
      headers: { "Content-Type": "text/html" },
    },
  );
}

// Datastar v1's @get() action expects a Server-Sent Events response. We relay
// the session + customer state through better-auth's own handler (via two
// internal sub-Requests that forward the original cookie header), then
// format the result as a `datastar-patch-signals` SSE event. The browser-side
// @get('/api/auth/initial-state') in data-init consumes this and merges the
// signal updates into the per-element signal store.
async function handleInitialState(
  request: Request,
  env: Env,
): Promise<Response> {
  const auth = createAuth(env as any, undefined, getBaseURL(request));
  const forwardHeaders = new Headers(request.headers);

  let user: unknown = null;
  let customerState: unknown = null;

  try {
    const sessionReq = new Request(
      new URL("/api/auth/get-session", request.url),
      { headers: forwardHeaders },
    );
    const sessionResp = await auth.handler(sessionReq);
    if (sessionResp.status === 200) {
      const session = (await sessionResp.json()) as { user?: unknown };
      user = session?.user ?? null;
    }
  } catch (_err) {
    // Leave user = null.
  }

  if (user) {
    try {
      const stateReq = new Request(
        new URL("/api/auth/customer/state", request.url),
        { headers: forwardHeaders },
      );
      const stateResp = await auth.handler(stateReq);
      if (stateResp.status === 200) {
        const stateJson = (await stateResp.json()) as { data?: unknown };
        customerState = stateJson?.data ?? null;
      }
    } catch (_err) {
      // Leave customerState = null.
    }
  }

  // Flip loading/sessionChecked in the same SSE event so the "CHECKING
  // SESSION…" indicator goes away and the gated sections render.
  // Surface name / email / tier / subscriptionStatus / activeSubscriptionStatus
  // as top-level signals (with safe defaults) so the page does not depend on
  // better-auth's response shapes — if better-auth renames or moves a
  // field, only this handler needs updating.
  const u = user as { name?: unknown; email?: unknown; tier?: unknown; subscriptionStatus?: unknown } | null;
  const cs = customerState as { activeSubscriptions?: { status?: unknown; product?: { name?: unknown } }[] } | null;
  const userName = str(u?.name, "Not set");
  const userEmail = str(u?.email, "");
  const userTier = str(u?.tier, "free");
  const userSubscriptionStatus = str(u?.subscriptionStatus, "none");
  const activeSubscriptionStatus = str(cs?.activeSubscriptions?.[0]?.status, "none");
  const activeSubscriptionPlanName = str(cs?.activeSubscriptions?.[0]?.product?.name, "");
  const hasActiveSubscription = bool(cs?.activeSubscriptions?.length);

  console.log(JSON.stringify({
    event: "initial_state_served",
    authenticated: Boolean(user),
    tier: userTier,
    subscriptionStatus: userSubscriptionStatus,
    activeSubscription: hasActiveSubscription,
  }));

  const payload = JSON.stringify({
    user,
    userName,
    userEmail,
    userTier,
    userSubscriptionStatus,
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

// Shared helper: reads the session cookie and returns the user object
// (id, email, name, tier, subscriptionStatus) or null if not authenticated.
// Used by handleIdentify and serveContent to avoid duplicating the
// Better Auth sub-request plumbing.
async function getSessionUser(
  request: Request,
  env: Env,
): Promise<{ id: string; email: string; name: string; tier: string; subscriptionStatus: string; image: string | null } | null> {
  const auth = createAuth(env as any, undefined, getBaseURL(request));
  const forwardHeaders = new Headers(request.headers);

  try {
    const sessionReq = new Request(
      new URL("/api/auth/get-session", request.url),
      { headers: forwardHeaders },
    );
    const sessionResp = await auth.handler(sessionReq);
    if (sessionResp.status !== 200) return null;
    const session = (await sessionResp.json()) as {
      user?: { id?: string; email?: string; name?: string; tier?: string; subscriptionStatus?: string; image?: string | null } | null;
    };
    const u = session?.user;
    if (!u?.id) return null;
    return {
      id: u.id,
      email: u.email ?? "",
      name: u.name ?? "",
      tier: u.tier ?? "free",
      subscriptionStatus: u.subscriptionStatus ?? "none",
      image: (u as any).image ?? null,
    };
  } catch {
    return null;
  }
}

// Returns the current user's id, email, name, and tier as JSON — or null if
// not authenticated. Called by the shared PostHog identify script on every
// page load so analytics are attributed to the correct user across all pages,
// not just /account.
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
