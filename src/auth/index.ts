import type { D1Database, IncomingRequestCfProperties } from "@cloudflare/workers-types";
import { betterAuth } from "better-auth";
import { withCloudflare } from "better-auth-cloudflare";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { drizzle } from "drizzle-orm/d1";
import { schema } from "../db/schema";
import { polar, checkout, portal, webhooks } from "@polar-sh/better-auth";
import { Polar } from "@polar-sh/sdk";

function createAuth(
  env?: { 
    DB: D1Database; 
    KV: KVNamespace; 
    R2_BUCKET: R2Bucket; 
    POLAR_ACCESS_TOKEN?: string; 
    POLAR_WEBHOOK_SECRET?: string;
    GOOGLE_CLIENT_ID?: string;
    GOOGLE_CLIENT_SECRET?: string;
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
        r2: env?.R2_BUCKET
          ? {
              bucket: env.R2_BUCKET,
              maxFileSize: 10 * 1024 * 1024,
              allowedTypes: [".jpg", ".jpeg", ".png", ".gif", ".pdf", ".doc", ".docx"],
              additionalFields: {
                description: { type: "string", required: false },
              },
            }
          : undefined,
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
          fields: {
            tier: { type: "string", required: false, defaultValue: "free" },
            subscriptionStatus: { type: "string", required: false, defaultValue: "none" },
          },
          ...(polarClient && {
            deleteUser: {
              enabled: true,
              afterDelete: async (user) => {
                // Sync customer deletion with Polar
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
                  successUrl: "/premium?checkout_id={CHECKOUT_ID}",
                  authenticatedUsersOnly: true,
                }),
                portal(),
                webhooks({
                  secret: env?.POLAR_WEBHOOK_SECRET || "",
                  onOrderPaid: async (payload) => {
                    console.log("Order paid:", payload);
                  },
                  onSubscriptionActive: async (payload) => {
                    console.log("Subscription active:", payload);
                  },
                  onSubscriptionCanceled: async (payload) => {
                    console.log("Subscription canceled:", payload);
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