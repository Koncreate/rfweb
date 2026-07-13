import type { D1Database, IncomingRequestCfProperties, KVNamespace } from "@cloudflare/workers-types";

import { betterAuth } from "better-auth";
import { withCloudflare } from "better-auth-cloudflare";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { drizzle } from "drizzle-orm/d1";
import { schema } from "../db/auth.schema";
import { polar, checkout, portal, webhooks } from "@polar-sh/better-auth";
import { Polar } from "@polar-sh/sdk";

function createAuth(
  env?: {
    DB: D1Database;
    KV: KVNamespace;
    POLAR_ACCESS_TOKEN?: string;
    POLAR_WEBHOOK_SECRET?: string;
    GOOGLE_CLIENT_ID?: string;
    GOOGLE_CLIENT_SECRET?: string;
    POSTHOG_PROJECT_API_KEY?: string;
  },
  cf?: IncomingRequestCfProperties,
  baseURL?: string
) {
  const db = env
    ? drizzle(env.DB, { schema, logger: true })
    : ({} as any);

  const polarClient = env?.POLAR_ACCESS_TOKEN
    ? new Polar({
        accessToken: env.POLAR_ACCESS_TOKEN,
        server: "production",
      })
    : null;

  return betterAuth({
    baseURL,
    ...withCloudflare(
      {
        cf: cf || {},
        d1: {
          db,
          options: {
            usePlural: true,
          },
        },
        kv: env?.KV,
      },
      {
        database: drizzleAdapter(db, {
          provider: "sqlite",
          usePlural: true,
        }),
        emailAndPassword: {
          enabled: true,
        },
        socialProviders: env?.GOOGLE_CLIENT_ID
          ? {
              google: {
                enabled: true,
                clientId: env.GOOGLE_CLIENT_ID,
                clientSecret: env.GOOGLE_CLIENT_SECRET,
              },
            }
          : undefined,
        rateLimit: {
          enabled: true,
          window: 60,
          max: 100,
        },
        user: {
          additionalFields: {
            tier: { type: "string", required: false, defaultValue: "free" },
            subscriptionStatus: { type: "string", required: false, defaultValue: "none" },
          },
          ...(polarClient && {
            deleteUser: {
              enabled: true,
              afterDelete: async (user) => {
                if (polarClient) {
                  await polarClient.customers.deleteExternal({ externalId: user.id });
                }
              },
            },
          }),
        },
        ...(polarClient && {
          plugins: [
            polar({
              client: polarClient,
              createCustomerOnSignUp: true,
              use: [
                checkout({
                  // The Polar `Product` type requires both `productId` and
                  // `slug`, but the polar better-auth runtime resolves slugs to
                  // productIds internally — so we declare slug-only and cast.
                  products: [
                    { productId: "5e026312-43a1-4d30-bd42-d789727d095c", slug: "conscript" },
                    { productId: "cfa5cf2d-94b6-4d7e-a319-748401805c70", slug: "knight" },
                    { productId: "fb62584e-6e7e-4039-a453-96ef63850ea9", slug: "command" },
                    { productId: "e2b2b464-db3d-4983-b79b-a4f7ef501968", slug: "annual-knight" },
                    { productId: "dd269ff4-21b8-4229-95d3-18f10fb9db2d", slug: "annual-command" },
                    { productId: "c50832bb-b91e-48a6-a025-eaf649a5f31a", slug: "donate" },
                  ],
                  successUrl: "/account",
                  authenticatedUsersOnly: true,
                }),
                portal(),
                webhooks({
                  secret: env?.POLAR_WEBHOOK_SECRET || "",
                  onOrderPaid: async (payload) => {
                    console.log(JSON.stringify({ event: "order_paid", orderId: payload.data?.id }));
                    await track(env?.POSTHOG_PROJECT_API_KEY, "order_paid", {
                      distinct_id: payload.data?.customer?.externalId ?? payload.data?.customerId,
                      order_id: payload.data?.id,
                    });
                  },
                  onSubscriptionActive: async (payload) => {
                    console.log(JSON.stringify({ event: "subscription_active", subscriptionId: payload.data?.id }));
                    await track(env?.POSTHOG_PROJECT_API_KEY, "subscription_active", {
                      distinct_id: payload.data?.customer?.externalId ?? payload.data?.customerId,
                      subscription_id: payload.data?.id,
                      product_name: payload.data?.product?.name,
                    });
                  },
                  onSubscriptionCanceled: async (payload) => {
                    console.log(JSON.stringify({ event: "subscription_canceled", subscriptionId: payload.data?.id }));
                    await track(env?.POSTHOG_PROJECT_API_KEY, "subscription_canceled", {
                      distinct_id: payload.data?.customer?.externalId ?? payload.data?.customerId,
                      subscription_id: payload.data?.id,
                      product_name: payload.data?.product?.name,
                    });
                  },
                }),
              ],
            }),
          ],
        }),
      }
    ),
  });
}

// For CLI schema generation
export const auth = createAuth();
export { createAuth };

// PostHog server-side event capture using the capture API directly
// (no SDK dependency). Called with `await` from webhook handlers so
// the Workers runtime keeps the isolate alive until the event is sent.
// Analytics failures are silently dropped.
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
    // dropped
  }
}