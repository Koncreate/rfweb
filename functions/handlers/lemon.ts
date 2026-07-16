/// <reference path="../../worker-configuration.d.ts" />

import { str } from "../../src/utils/str";
import { getSessionUser, track, tierFromVariant, parseVariants, verifyLemonSignature, mapEventToStatus, applyUserState } from "./helpers";
import type { LemonPayload } from "./helpers";

export async function handleCheckout(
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

  const checkoutOptions: Record<string, unknown> = {};
  const productOptions: Record<string, unknown> = {
    redirect_url: `${url.origin}/account?checkout=success`,
  };

  if (body.amount && typeof body.amount === "number" && body.amount > 0) {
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

export async function handlePortal(request: Request, env: Env): Promise<Response> {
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

export async function handleLemonWebhook(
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

  await track(env.POSTHOG_PROJECT_API_KEY, event, {
    distinct_id: userId,
    subscription_id: payload.data?.id,
    variant_name: payload.data?.attributes?.variant_name,
    status: payload.data?.attributes?.status,
  });

  if (!userId) {
    return new Response("ok (no user)", { status: 200 });
  }

  if (event.startsWith("order_")) {
    return new Response("ok", { status: 200 });
  }

  const status = mapEventToStatus(event);
  const variantId = payload.data?.attributes?.variant_id?.toString();
  let tier = tierFromVariant(env, variantId);
  let planName = str(payload.data?.attributes?.variant_name, "");

  let lsSubscriptionId: string | undefined;
  if (
    event === "subscription_created" ||
    event === "subscription_updated" ||
    event === "subscription_resumed"
  ) {
    const id = str(payload.data?.id?.toString(), "");
    if (id) lsSubscriptionId = id;
  }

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
